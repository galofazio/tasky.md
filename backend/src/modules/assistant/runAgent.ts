import {
  getAssistantMaxSteps,
  getAssistantMaxTokens,
  getAssistantTemperature,
} from "./modelConfig.js";
import { toAssistantHistoryMessages, type ChatHistoryMessage } from "./chatHistory.repository.js";
import { buildRuntimeContextInstruction, buildRuntimeTemporalContext, type ResolvedDateReference } from "./runtimeContext.js";
import {
  buildFallbackScheduleAnswer,
  buildStandardizedScheduleAnswer,
  buildScheduleEvidenceInstruction,
  queryDeterministicScheduleEvidence
} from "./scheduleLookup.js";
import { assistantSystemPrompt } from "./systemPrompt.js";
import { assistantToolDefinitions, executeAssistantToolCall } from "./tools.js";
import type { AssistantMessage, AssistantProvider } from "./providers/assistantProvider.js";
import { createAssistantProvider } from "./providers/providerFactory.js";

function extractAssistantReply(content: string | null): string {
  return (content ?? "").trim();
}

function sanitizeAssistantReply(reply: string): string {
  return reply
    .replace(/\[TOOL_CALLS\][\s\S]*?(?=\n[A-Z][^\n]*:|\n\n|$)/g, "")
    .replace(/\[ARGS\]\{[\s\S]*?\}(?=\n|$)/g, "")
    .replace(/^\s*\[TOOL_CALLS\].*$/gim, "")
    .replace(/^\s*\[ARGS\].*$/gim, "")
    .trim();
}

function isLeakedToolReply(rawReply: string, sanitizedReply: string): boolean {
  if (/\[TOOL_CALLS\]|\[ARGS\]/i.test(rawReply)) {
    return true;
  }

  return !sanitizedReply;
}

function buildToolErrorPayload(toolName: string, messageText: string): string {
  let recovery: string | undefined;

  if (/Invalid JSON tool arguments/i.test(messageText)) {
    recovery = "Retry the same tool with arguments as one valid JSON object. Escape newlines in string values and do not include Markdown fences or comments.";
  } else if (/missing 'expectedHash'|file changed since last read/i.test(messageText)) {
    recovery = "Call read_file for the same file, then retry write_file with expectedHash set to the returned fileHash.";
  } else if (/removes too much existing content/i.test(messageText)) {
    recovery = "Retry with a minimal edit that preserves unrelated content. Use force=true only if the user explicitly requested a large replacement.";
  } else if (/Path traversal|inside VAULT_ROOT|not allowed/i.test(messageText)) {
    recovery = "Use only a relative path inside the vault.";
  }

  return JSON.stringify({ error: messageText, tool: toolName, recovery });
}

function logInvalidToolArguments(toolName: string, rawArguments: string): void {
  if (process.env.ASSISTANT_TRACE !== "1") {
    return;
  }

  const preview = rawArguments.replace(/\s+/g, " ").slice(0, 500);
  console.warn(`[assistant] invalid_tool_arguments name=${toolName} preview=${preview}`);
}

function logAssistantModelCall(label: string, durationMs: number, toolCallCount: number): void {
  if (process.env.ASSISTANT_TRACE !== "1") {
    return;
  }
  console.info(`[assistant] model_call label=${label} durationMs=${durationMs} toolCalls=${toolCallCount}`);
}

async function completeWithTelemetry(
  provider: AssistantProvider,
  label: string,
  input: Parameters<AssistantProvider["complete"]>[0]
): Promise<Awaited<ReturnType<AssistantProvider["complete"]>>> {
  const startedAt = Date.now();
  const completion = await provider.complete(input);
  logAssistantModelCall(label, Date.now() - startedAt, completion.toolCalls.length);
  return completion;
}

async function generateRepairReply(
  provider: AssistantProvider,
  conversation: AssistantMessage[]
): Promise<string | null> {
  try {
    const completion = await completeWithTelemetry(provider, "repair", {
      temperature: getAssistantTemperature(),
      maxTokens: getAssistantMaxTokens(),
      toolChoice: "none",
      messages: [
        ...conversation,
        {
          role: "system",
          content:
            "Rewrite the final answer for the user. Do not include any tool syntax, JSON, or internal traces. Be brief and direct."
        }
      ]
    });
    const repairedRaw = extractAssistantReply(completion.content);
    const repairedSanitized = sanitizeAssistantReply(repairedRaw);
    return repairedSanitized || null;
  } catch {
    return null;
  }
}

export type RunAgentResult = {
  reply: string;
  resolvedDates: ResolvedDateReference[];
  didMutateTasks: boolean;
};

export type RunAgentInput = {
  message: string;
  chatHistory: ChatHistoryMessage[];
};

export async function runAgent(input: RunAgentInput): Promise<RunAgentResult> {
  const { message, chatHistory } = input;
  const provider = await createAssistantProvider();
  const runtimeContext = buildRuntimeTemporalContext(message);
  const runtimeInstruction = buildRuntimeContextInstruction(runtimeContext);
  const scheduleEvidence = await queryDeterministicScheduleEvidence(message, runtimeContext);
  const historyMessages = toAssistantHistoryMessages(chatHistory);
  let didMutateTasks = false;

  if (scheduleEvidence) {
    const scheduleConversation: AssistantMessage[] = [
      { role: "system", content: assistantSystemPrompt },
      { role: "system", content: runtimeInstruction },
      { role: "system", content: buildScheduleEvidenceInstruction(scheduleEvidence) },
      ...historyMessages,
      { role: "user", content: message }
    ];

    const completion = await completeWithTelemetry(provider, "schedule", {
      temperature: getAssistantTemperature(),
      maxTokens: getAssistantMaxTokens(),
      toolChoice: "none",
      messages: scheduleConversation
    });

    const rawReply = extractAssistantReply(completion.content);
    const reply = sanitizeAssistantReply(rawReply);
    if (isLeakedToolReply(rawReply, reply)) {
      const repairedReply = await generateRepairReply(provider, scheduleConversation);
      if (repairedReply) {
        return { reply: repairedReply, resolvedDates: runtimeContext.resolvedDates, didMutateTasks };
      }
      return {
        reply: buildFallbackScheduleAnswer(scheduleEvidence),
        resolvedDates: runtimeContext.resolvedDates,
        didMutateTasks
      };
    }

    if (!reply) {
      return {
        reply: buildFallbackScheduleAnswer(scheduleEvidence),
        resolvedDates: runtimeContext.resolvedDates,
        didMutateTasks
      };
    }

    if (scheduleEvidence.matchedTasks.length && /\b(no tasks|no matching tasks|nothing scheduled|nothing found)\b/i.test(reply)) {
      return {
        reply: buildStandardizedScheduleAnswer(scheduleEvidence),
        resolvedDates: runtimeContext.resolvedDates,
        didMutateTasks
      };
    }

    if (scheduleEvidence.matchedTasks.length) {
      return {
        reply: buildStandardizedScheduleAnswer(scheduleEvidence),
        resolvedDates: runtimeContext.resolvedDates,
        didMutateTasks
      };
    }

    return { reply: buildStandardizedScheduleAnswer(scheduleEvidence), resolvedDates: runtimeContext.resolvedDates, didMutateTasks };
  }

  const conversation: AssistantMessage[] = [
    { role: "system", content: assistantSystemPrompt },
    { role: "system", content: runtimeInstruction },
    ...historyMessages,
    { role: "user", content: message }
  ];

  for (let step = 0; step < getAssistantMaxSteps(); step += 1) {
    const completion = await completeWithTelemetry(provider, `tool_loop:${step + 1}`, {
      temperature: getAssistantTemperature(),
      maxTokens: getAssistantMaxTokens(),
      toolChoice: "auto",
      messages: conversation,
      tools: assistantToolDefinitions
    });

    conversation.push({
      role: "assistant",
      content: completion.content,
      toolCalls: completion.toolCalls
    });

    if (!completion.toolCalls.length) {
      const rawReply = extractAssistantReply(completion.content);
      const reply = sanitizeAssistantReply(rawReply);
      if (isLeakedToolReply(rawReply, reply)) {
        const repairedReply = await generateRepairReply(provider, conversation);
        if (repairedReply) {
          return { reply: repairedReply, resolvedDates: runtimeContext.resolvedDates, didMutateTasks };
        }
      }
      if (reply) {
        return { reply, resolvedDates: runtimeContext.resolvedDates, didMutateTasks };
      }
      break;
    }

    for (const toolCall of completion.toolCalls) {
      try {
        const result = await executeAssistantToolCall(toolCall.name, toolCall.arguments);
        if (
          (toolCall.name === "write_file" || toolCall.name === "append_to_file" || toolCall.name === "replace_in_file") &&
          result &&
          typeof result === "object" &&
          "path" in result &&
          typeof result.path === "string" &&
          /(^|\/)(tasks|completedTasks)\.md$/i.test(result.path)
        ) {
          didMutateTasks = true;
        }
        conversation.push({
          role: "tool",
          toolCallId: toolCall.id,
          content: JSON.stringify(result)
        });
      } catch (error) {
        const messageText = error instanceof Error ? error.message : "Unexpected tool error";
        console.warn(`[assistant] tool_error name=${toolCall.name} message=${messageText}`);
        if (/Invalid JSON tool arguments/i.test(messageText)) {
          logInvalidToolArguments(toolCall.name, toolCall.arguments);
        }
        conversation.push({
          role: "tool",
          toolCallId: toolCall.id,
          content: buildToolErrorPayload(toolCall.name, messageText),
          isError: true
        });
      }
    }
  }

  try {
    const fallbackCompletion = await completeWithTelemetry(provider, "fallback", {
      temperature: getAssistantTemperature(),
      maxTokens: getAssistantMaxTokens(),
      toolChoice: "none",
      messages: [
        ...conversation,
        {
          role: "system",
          content:
            "The tool loop ended before completion. Give the best concise final answer from available evidence only. If something is missing, state exactly what is missing in one sentence."
        }
      ]
    });
    const fallbackReply = extractAssistantReply(fallbackCompletion.content);
    if (fallbackReply) {
      return { reply: fallbackReply, resolvedDates: runtimeContext.resolvedDates, didMutateTasks };
    }
  } catch {
    // Fall through to static fallback.
  }

  return {
    reply: "I couldn't complete all steps. Please retry with a shorter request or split it into two messages.",
    resolvedDates: runtimeContext.resolvedDates,
    didMutateTasks
  };
}
