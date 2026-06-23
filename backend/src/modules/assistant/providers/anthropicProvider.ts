import Anthropic from "@anthropic-ai/sdk";
import type {
  ContentBlockParam,
  MessageParam,
  TextBlock,
  Tool,
  ToolChoice,
  ToolUseBlock,
} from "@anthropic-ai/sdk/resources/messages/messages";
import type {
  AssistantCompleteInput,
  AssistantCompleteResult,
  AssistantMessage,
  AssistantProvider,
  AssistantToolCall,
  AssistantToolDefinition
} from "./assistantProvider.js";
import { toAssistantProviderError } from "./providerErrors.js";

type AnthropicProviderOptions = {
  apiKey: string;
  baseURL?: string;
  modelName: string;
};

function toAnthropicTool(tool: AssistantToolDefinition): Tool {
  return {
    name: tool.name,
    description: tool.description,
    input_schema: tool.parameters
  };
}

function parseToolArguments(argumentsText: string): unknown {
  try {
    return JSON.parse(argumentsText) as unknown;
  } catch {
    return {};
  }
}

function toAnthropicMessages(messages: AssistantMessage[]): MessageParam[] {
  const mappedMessages: MessageParam[] = [];

  for (let index = 0; index < messages.length; index += 1) {
    const message = messages[index];

    if (message.role === "tool") {
      const content: ContentBlockParam[] = [];
      while (index < messages.length && messages[index].role === "tool") {
        const toolMessage = messages[index];
        if (toolMessage.role !== "tool") {
          break;
        }
        content.push({
          type: "tool_result",
          tool_use_id: toolMessage.toolCallId,
          content: toolMessage.content,
          is_error: toolMessage.isError
        });
        index += 1;
      }
      index -= 1;
      mappedMessages.push({ role: "user", content });
      continue;
    }

    if (message.role === "assistant" && message.toolCalls?.length) {
      mappedMessages.push({
        role: "assistant",
        content: [
          ...(message.content ? [{ type: "text" as const, text: message.content }] : []),
          ...message.toolCalls.map((toolCall) => ({
            type: "tool_use" as const,
            id: toolCall.id,
            name: toolCall.name,
            input: parseToolArguments(toolCall.arguments)
          }))
        ]
      });
      continue;
    }

    mappedMessages.push({
      role: message.role,
      content: message.content
    });
  }

  return mappedMessages;
}

function toAnthropicToolChoice(toolChoice: AssistantCompleteInput["toolChoice"]): ToolChoice {
  return { type: toolChoice === "auto" ? "auto" : "none" };
}

function isTextBlock(block: unknown): block is TextBlock {
  return !!block && typeof block === "object" && (block as { type?: unknown }).type === "text";
}

function isToolUseBlock(block: unknown): block is ToolUseBlock {
  return !!block && typeof block === "object" && (block as { type?: unknown }).type === "tool_use";
}

function fromAnthropicToolUse(block: ToolUseBlock): AssistantToolCall {
  return {
    id: block.id,
    name: block.name,
    arguments: JSON.stringify(block.input ?? {})
  };
}

export class AnthropicAssistantProvider implements AssistantProvider {
  private readonly client: Anthropic;
  private readonly modelName: string;

  constructor(options: AnthropicProviderOptions) {
    this.client = new Anthropic({
      apiKey: options.apiKey,
      baseURL: options.baseURL
    });
    this.modelName = options.modelName;
  }

  async complete(input: AssistantCompleteInput): Promise<AssistantCompleteResult> {
    const message = await this.client.messages
      .create({
        model: this.modelName,
        max_tokens: input.maxTokens,
        temperature: input.temperature,
        messages: toAnthropicMessages(input.messages),
        ...(input.tools?.length
          ? {
              tools: input.tools.map(toAnthropicTool),
              tool_choice: toAnthropicToolChoice(input.toolChoice)
            }
          : {})
      })
      .catch((error: unknown) => {
        throw toAssistantProviderError("anthropic", error);
      });

    return {
      content: message.content.filter(isTextBlock).map((block) => block.text).join("").trim(),
      toolCalls: message.content.filter(isToolUseBlock).map(fromAnthropicToolUse)
    };
  }
}

export function createAnthropicProvider(options: AnthropicProviderOptions): AnthropicAssistantProvider {
  return new AnthropicAssistantProvider(options);
}
