import { HttpError } from "../../../shared/http/httpError.js";
import type { AssistantProviderName } from "./assistantProvider.js";

function getProviderStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") {
    return undefined;
  }

  const status = (error as { status?: unknown }).status;
  if (typeof status === "number") {
    return status;
  }

  const statusCode = (error as { statusCode?: unknown }).statusCode;
  return typeof statusCode === "number" ? statusCode : undefined;
}

function getProviderErrorText(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return typeof error === "string" ? error : "";
}

function isConnectionError(error: unknown): boolean {
  const message = getProviderErrorText(error);
  const name = error && typeof error === "object" ? (error as { name?: unknown }).name : undefined;
  return (
    name === "APIConnectionError" ||
    name === "APIConnectionTimeoutError" ||
    /fetch failed|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|network|connection/i.test(message)
  );
}

function getProviderDisplayName(providerName: AssistantProviderName): string {
  switch (providerName) {
    case "lmstudio":
      return "LM Studio";
    case "openai":
      return "OpenAI";
    case "anthropic":
      return "Anthropic";
    default:
      return providerName satisfies never;
  }
}

function buildProviderMessage(providerName: AssistantProviderName, error: unknown): { statusCode: number; message: string } {
  const displayName = getProviderDisplayName(providerName);
  const status = getProviderStatus(error);
  const errorText = getProviderErrorText(error);

  if (/Missing ASSISTANT_API_KEY/i.test(errorText)) {
    return {
      statusCode: 400,
      message: `Missing ASSISTANT_API_KEY for ${displayName}. Set ASSISTANT_API_KEY or switch ASSISTANT_PROVIDER.`
    };
  }

  if (status === 401) {
    return {
      statusCode: 401,
      message: `${displayName} rejected the assistant API key. Check ASSISTANT_API_KEY.`
    };
  }

  if (status === 403) {
    return {
      statusCode: 403,
      message: `${displayName} denied access. Check the API key permissions and selected ASSISTANT_MODEL.`
    };
  }

  if (status === 404) {
    return {
      statusCode: 400,
      message: `${displayName} could not find the selected model or endpoint. Check ASSISTANT_MODEL and ASSISTANT_BASE_URL.`
    };
  }

  if (status === 429) {
    return {
      statusCode: 429,
      message: `${displayName} rate limit or quota was exceeded. Check provider billing, quota, or retry later.`
    };
  }

  if (status === 400 || status === 422) {
    return {
      statusCode: 400,
      message: `${displayName} rejected the assistant request. Check ASSISTANT_MODEL and provider compatibility.`
    };
  }

  if (status && status >= 500) {
    return {
      statusCode: 503,
      message: `${displayName} is temporarily unavailable. Retry later or switch ASSISTANT_PROVIDER.`
    };
  }

  if (isConnectionError(error)) {
    return {
      statusCode: 503,
      message: `Could not reach ${displayName}. Check ASSISTANT_BASE_URL and whether the provider is running.`
    };
  }

  return {
    statusCode: 502,
    message: `${displayName} assistant request failed. Check ASSISTANT_PROVIDER, ASSISTANT_MODEL, and provider configuration.`
  };
}

export class AssistantProviderError extends HttpError {
  constructor(
    public readonly providerName: AssistantProviderName,
    error: unknown
  ) {
    const providerError = buildProviderMessage(providerName, error);
    super(providerError.statusCode, providerError.message);
  }
}

export function toAssistantProviderError(providerName: AssistantProviderName, error: unknown): AssistantProviderError {
  if (error instanceof AssistantProviderError) {
    return error;
  }
  return new AssistantProviderError(providerName, error);
}
