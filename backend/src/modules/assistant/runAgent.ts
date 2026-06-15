import OpenAI from "openai";
import {
  getAssistantApiKey,
  getAssistantBaseUrl,
  getAssistantMaxSteps,
  getAssistantMaxTokens,
  getAssistantModelName,
  getAssistantTemperature,
} from "./modelConfig.js";
import { toOpenAiHistoryMessages, type ChatHistoryMessage } from "./chatHistory.repository.js";
import { buildRuntimeContextInstruction, buildRuntimeTemporalContext, type ResolvedDateReference } from "./runtimeContext.js";
import {
  buildFallbackScheduleAnswer,
  buildStandardizedScheduleAnswer,
  buildScheduleEvidenceInstruction,
  queryDeterministicScheduleEvidence
} from "./scheduleLookup.js";
import { assistantSystemPrompt } from "./systemPrompt.js";
import { assistantToolDefinitions, executeAssistantToolCall } from "./tools.js";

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

async function generateRepairReply(
  client: OpenAI,
  modelName: string,
  conversation: OpenAI.Chat.Completions.ChatCompletionMessageParam[]
): Promise<string | null> {
  try {
    const completion = await client.chat.completions.create({
      model: modelName,
      temperature: getAssistantTemperature(),
      max_tokens: getAssistantMaxTokens(),
      tool_choice: "none",
      messages: [
        ...conversation,
        {
          role: "system",
          content:
            "Rewrite the final answer for the user. Do not include any tool syntax, JSON, or internal traces. Be brief and direct."
        }
      ]
    });
    const repairedRaw = extractAssistantReply(completion.choices[0]?.message?.content ?? "");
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
  const openAiClient = new OpenAI({
    apiKey: getAssistantApiKey(),
    baseURL: getAssistantBaseUrl()
  });
  const modelName = getAssistantModelName();
  const runtimeContext = buildRuntimeTemporalContext(message);
  const runtimeInstruction = buildRuntimeContextInstruction(runtimeContext);
  const scheduleEvidence = await queryDeterministicScheduleEvidence(message, runtimeContext);
  const historyMessages = toOpenAiHistoryMessages(chatHistory);
  let didMutateTasks = false;

  if (scheduleEvidence) {
    const scheduleConversation: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: "system", content: assistantSystemPrompt },
      { role: "system", content: runtimeInstruction },
      { role: "system", content: buildScheduleEvidenceInstruction(scheduleEvidence) },
      ...historyMessages,
      { role: "user", content: message }
    ];

    const completion = await openAiClient.chat.completions.create({
      model: modelName,
      temperature: getAssistantTemperature(),
      max_tokens: getAssistantMaxTokens(),
      messages: scheduleConversation
    });

    const rawReply = extractAssistantReply(completion.choices[0]?.message?.content ?? "");
    const reply = sanitizeAssistantReply(rawReply);
    if (isLeakedToolReply(rawReply, reply)) {
      const repairedReply = await generateRepairReply(openAiClient, modelName, scheduleConversation);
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

  const conversation: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: assistantSystemPrompt },
    { role: "system", content: runtimeInstruction },
    ...historyMessages,
    { role: "user", content: message }
  ];

  for (let step = 0; step < getAssistantMaxSteps(); step += 1) {
    const completion = await openAiClient.chat.completions.create({
      model: modelName,
      temperature: getAssistantTemperature(),
      max_tokens: getAssistantMaxTokens(),
      tool_choice: "auto",
      messages: conversation,
      tools: assistantToolDefinitions
    });

    const assistantMessage = completion.choices[0]?.message;
    if (!assistantMessage) {
      throw new Error("OpenAI returned an empty response");
    }

    conversation.push({
      role: "assistant",
      content: assistantMessage.content ?? "",
      tool_calls: assistantMessage.tool_calls
    });

    if (!assistantMessage.tool_calls?.length) {
      const rawReply = extractAssistantReply(assistantMessage.content);
      const reply = sanitizeAssistantReply(rawReply);
      if (isLeakedToolReply(rawReply, reply)) {
        const repairedReply = await generateRepairReply(openAiClient, modelName, conversation);
        if (repairedReply) {
          return { reply: repairedReply, resolvedDates: runtimeContext.resolvedDates, didMutateTasks };
        }
      }
      if (reply) {
        return { reply, resolvedDates: runtimeContext.resolvedDates, didMutateTasks };
      }
      break;
    }

    for (const toolCall of assistantMessage.tool_calls) {
      if (toolCall.type !== "function") {
        continue;
      }

      try {
        const result = await executeAssistantToolCall(toolCall.function.name, toolCall.function.arguments);
        if (
          toolCall.function.name === "write_file" &&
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
          tool_call_id: toolCall.id,
          content: JSON.stringify(result)
        });
      } catch (error) {
        const messageText = error instanceof Error ? error.message : "Unexpected tool error";
        conversation.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: JSON.stringify({ error: messageText })
        });
      }
    }
  }

  try {
    const fallbackCompletion = await openAiClient.chat.completions.create({
      model: modelName,
      temperature: getAssistantTemperature(),
      max_tokens: getAssistantMaxTokens(),
      tool_choice: "none",
      messages: [
        ...conversation,
        {
          role: "system",
          content:
            "The tool loop ended before completion. Give the best concise final answer from available evidence only. If something is missing, state exactly what is missing in one sentence."
        }
      ]
    });
    const fallbackReply = extractAssistantReply(fallbackCompletion.choices[0]?.message?.content ?? "");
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
