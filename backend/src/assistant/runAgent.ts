import OpenAI from "openai";
import {
  getFallbackModelPrefixes,
  getAssistantMaxSteps,
  getAssistantMaxTokens,
  getAssistantTemperature,
  getLmStudioApiKey,
  getLmStudioBaseUrl,
  getLmStudioModelName
} from "./modelConfig.js";
import { buildRuntimeContextInstruction, buildRuntimeTemporalContext, type ResolvedDateReference } from "./runtimeContext.js";
import {
  buildFallbackScheduleAnswer,
  buildScheduleEvidenceInstruction,
  queryDeterministicScheduleEvidence
} from "./scheduleLookup.js";
import { assistantSystemPrompt } from "./systemPrompt.js";
import { assistantToolDefinitions, executeAssistantToolCall } from "./tools.js";

function extractAssistantReply(content: string | null): string {
  return (content ?? "").trim();
}

export type RunAgentResult = {
  reply: string;
  resolvedDates: ResolvedDateReference[];
};

async function resolveModelName(client: OpenAI): Promise<string> {
  const configuredModel = getLmStudioModelName();

  try {
    const listedModels = await client.models.list();
    const availableModelIds = listedModels.data.map((model) => model.id).filter((id): id is string => typeof id === "string");

    if (availableModelIds.includes(configuredModel)) {
      return configuredModel;
    }

    for (const prefix of getFallbackModelPrefixes()) {
      const matchingModel = availableModelIds.find((id) => id.toLowerCase().startsWith(prefix.toLowerCase()));
      if (matchingModel) {
        return matchingModel;
      }
    }

    if (availableModelIds.length) {
      return availableModelIds[0];
    }
  } catch {
    // If LM Studio model listing fails, fall back to configured model id.
  }

  return configuredModel;
}

export async function runAgent(message: string): Promise<RunAgentResult> {
  const lmStudioClient = new OpenAI({
    baseURL: getLmStudioBaseUrl(),
    apiKey: getLmStudioApiKey()
  });
  const resolvedModelName = await resolveModelName(lmStudioClient);
  const runtimeContext = buildRuntimeTemporalContext(message);
  const runtimeInstruction = buildRuntimeContextInstruction(runtimeContext);
  const scheduleEvidence = await queryDeterministicScheduleEvidence(message, runtimeContext);

  if (scheduleEvidence) {
    const completion = await lmStudioClient.chat.completions.create({
      model: resolvedModelName,
      temperature: getAssistantTemperature(),
      max_tokens: getAssistantMaxTokens(),
      messages: [
        { role: "system", content: assistantSystemPrompt },
        { role: "system", content: runtimeInstruction },
        { role: "system", content: buildScheduleEvidenceInstruction(scheduleEvidence) },
        { role: "user", content: message }
      ]
    });

    const reply = extractAssistantReply(completion.choices[0]?.message?.content ?? "");
    if (!reply) {
      return {
        reply: buildFallbackScheduleAnswer(scheduleEvidence),
        resolvedDates: runtimeContext.resolvedDates
      };
    }

    if (scheduleEvidence.matchedTasks.length && /\b(no tasks|no matching tasks|nothing scheduled|nothing found)\b/i.test(reply)) {
      return {
        reply: buildFallbackScheduleAnswer(scheduleEvidence),
        resolvedDates: runtimeContext.resolvedDates
      };
    }

    return { reply, resolvedDates: runtimeContext.resolvedDates };
  }

  const conversation: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: assistantSystemPrompt },
    { role: "system", content: runtimeInstruction },
    { role: "user", content: message }
  ];

  for (let step = 0; step < getAssistantMaxSteps(); step += 1) {
    const completion = await lmStudioClient.chat.completions.create({
      model: resolvedModelName,
      temperature: getAssistantTemperature(),
      max_tokens: getAssistantMaxTokens(),
      tool_choice: "auto",
      messages: conversation,
      tools: assistantToolDefinitions
    });

    const assistantMessage = completion.choices[0]?.message;
    if (!assistantMessage) {
      throw new Error("LM Studio returned an empty response");
    }

    conversation.push({
      role: "assistant",
      content: assistantMessage.content ?? "",
      tool_calls: assistantMessage.tool_calls
    });

    if (!assistantMessage.tool_calls?.length) {
      const reply = extractAssistantReply(assistantMessage.content);
      if (reply) {
        return { reply, resolvedDates: runtimeContext.resolvedDates };
      }
      break;
    }

    for (const toolCall of assistantMessage.tool_calls) {
      if (toolCall.type !== "function") {
        continue;
      }

      try {
        const result = await executeAssistantToolCall(toolCall.function.name, toolCall.function.arguments);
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

  return {
    reply: "I couldn't finish the request within the step limit. Please try a more specific instruction.",
    resolvedDates: runtimeContext.resolvedDates
  };
}
