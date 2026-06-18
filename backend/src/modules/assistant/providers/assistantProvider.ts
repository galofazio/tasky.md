export type AssistantProviderName = "lmstudio" | "openai" | "anthropic";

export type JsonSchemaObject = {
  type: "object";
  properties?: Record<string, unknown>;
  required?: string[];
  additionalProperties?: boolean;
};

export type AssistantToolDefinition = {
  name: string;
  description: string;
  parameters: JsonSchemaObject;
};

export type AssistantToolCall = {
  id: string;
  name: string;
  arguments: string;
};

export type AssistantTextMessage = {
  role: "system" | "user" | "assistant";
  content: string;
  toolCalls?: AssistantToolCall[];
};

export type AssistantToolResultMessage = {
  role: "tool";
  toolCallId: string;
  content: string;
  isError?: boolean;
};

export type AssistantMessage = AssistantTextMessage | AssistantToolResultMessage;

export type AssistantCompleteInput = {
  messages: AssistantMessage[];
  tools?: AssistantToolDefinition[];
  toolChoice?: "auto" | "none";
  temperature: number;
  maxTokens: number;
};

export type AssistantCompleteResult = {
  content: string;
  toolCalls: AssistantToolCall[];
};

export type AssistantProvider = {
  complete(input: AssistantCompleteInput): Promise<AssistantCompleteResult>;
};
