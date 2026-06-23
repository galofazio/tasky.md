import OpenAI from "openai";
import type {
  AssistantCompleteInput,
  AssistantCompleteResult,
  AssistantMessage,
  AssistantProvider,
  AssistantProviderName,
  AssistantToolCall,
  AssistantToolDefinition
} from "./assistantProvider.js";
import { toAssistantProviderError } from "./providerErrors.js";

type OpenAiCompatibleProviderOptions = {
  apiKey: string;
  baseURL?: string;
  modelName: string;
  providerName: Extract<AssistantProviderName, "lmstudio" | "openai">;
};

function toOpenAiTool(tool: AssistantToolDefinition, strict: boolean): OpenAI.Chat.Completions.ChatCompletionTool {
  return {
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
      ...(strict ? { strict: true } : {})
    }
  };
}

function toOpenAiMessage(message: AssistantMessage): OpenAI.Chat.Completions.ChatCompletionMessageParam {
  if (message.role === "tool") {
    return {
      role: "tool",
      tool_call_id: message.toolCallId,
      content: message.content
    };
  }

  if (message.role === "assistant" && message.toolCalls?.length) {
    return {
      role: "assistant",
      content: message.content,
      tool_calls: message.toolCalls.map((toolCall) => ({
        id: toolCall.id,
        type: "function",
        function: {
          name: toolCall.name,
          arguments: toolCall.arguments
        }
      }))
    };
  }

  return {
    role: message.role,
    content: message.content
  };
}

function isOpenAiFunctionToolCall(
  toolCall: OpenAI.Chat.Completions.ChatCompletionMessageToolCall
): toolCall is OpenAI.Chat.Completions.ChatCompletionMessageFunctionToolCall {
  return toolCall.type === "function";
}

function fromOpenAiToolCall(toolCall: OpenAI.Chat.Completions.ChatCompletionMessageFunctionToolCall): AssistantToolCall {
  return {
    id: toolCall.id,
    name: toolCall.function.name,
    arguments: toolCall.function.arguments
  };
}

export class OpenAiCompatibleAssistantProvider implements AssistantProvider {
  private readonly client: OpenAI;
  private readonly modelName: string;
  private readonly providerName: Extract<AssistantProviderName, "lmstudio" | "openai">;

  constructor(options: OpenAiCompatibleProviderOptions) {
    this.client = new OpenAI({
      apiKey: options.apiKey,
      baseURL: options.baseURL
    });
    this.modelName = options.modelName;
    this.providerName = options.providerName;
  }

  async complete(input: AssistantCompleteInput): Promise<AssistantCompleteResult> {
    const completion = await this.client.chat.completions
      .create({
        model: this.modelName,
        temperature: input.temperature,
        max_tokens: input.maxTokens,
        messages: input.messages.map(toOpenAiMessage),
        ...(input.tools?.length
          ? {
              tool_choice: input.toolChoice ?? "auto",
              tools: input.tools.map((tool) => toOpenAiTool(tool, this.providerName === "openai"))
            }
          : {})
      })
      .catch((error: unknown) => {
        throw toAssistantProviderError(this.providerName, error);
      });

    const message = completion.choices[0]?.message;
    if (!message) {
      throw new Error("Assistant provider returned an empty response");
    }

    return {
      content: message.content ?? "",
      toolCalls: message.tool_calls?.filter(isOpenAiFunctionToolCall).map(fromOpenAiToolCall) ?? []
    };
  }
}
