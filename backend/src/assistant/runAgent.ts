import OpenAI from "openai";
import { assistantSystemPrompt } from "./systemPrompt.js";
import { assistantToolDefinitions, executeAssistantToolCall } from "./tools.js";

const MAX_AGENT_STEPS = 12;
const DEFAULT_MODEL = "qwen3-coder-30b";
const DEFAULT_BASE_URL = "http://localhost:1234/v1";
const DEFAULT_API_KEY = "lm-studio";

const lmStudioClient = new OpenAI({
  baseURL: DEFAULT_BASE_URL,
  apiKey: process.env.LM_STUDIO_API_KEY ?? DEFAULT_API_KEY
});

function getModelName(): string {
  return process.env.LM_STUDIO_MODEL?.trim() || DEFAULT_MODEL;
}

function extractAssistantReply(content: string | null): string {
  return (content ?? "").trim();
}

export async function runAgent(message: string): Promise<string> {
  const conversation: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: assistantSystemPrompt },
    { role: "user", content: message }
  ];

  for (let step = 0; step < MAX_AGENT_STEPS; step += 1) {
    const completion = await lmStudioClient.chat.completions.create({
      model: getModelName(),
      temperature: 0.2,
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
        return reply;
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

  return "I couldn't finish the request within the step limit. Please try a more specific instruction.";
}
