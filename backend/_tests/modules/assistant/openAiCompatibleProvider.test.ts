import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  openAiCtor: vi.fn(),
  chatCreate: vi.fn()
}));

vi.mock("openai", () => {
  class OpenAIMock {
    chat = {
      completions: {
        create: mocks.chatCreate
      }
    };

    constructor(options: unknown) {
      mocks.openAiCtor(options);
    }
  }

  return { default: OpenAIMock };
});

import { OpenAiCompatibleAssistantProvider } from "../../../src/modules/assistant/providers/openAiCompatibleProvider.js";

describe("OpenAiCompatibleAssistantProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.chatCreate.mockResolvedValue({
      choices: [
        {
          message: {
            content: "Done",
            tool_calls: [
              {
                id: "call_1",
                type: "function",
                function: {
                  name: "read_file",
                  arguments: "{\"relativePath\":\"tasks.md\"}"
                }
              }
            ]
          }
        }
      ]
    });
  });

  it("maps Tasky assistant messages and tools to OpenAI-compatible chat completions", async () => {
    const provider = new OpenAiCompatibleAssistantProvider({
      apiKey: "test-key",
      baseURL: "http://provider.test/v1",
      modelName: "test-model",
      providerName: "openai"
    });

    const result = await provider.complete({
      temperature: 0,
      maxTokens: 320,
      toolChoice: "auto",
      messages: [
        { role: "system", content: "System prompt" },
        { role: "user", content: "Read tasks" },
        {
          role: "assistant",
          content: "",
          toolCalls: [{ id: "call_0", name: "list_dir", arguments: "{}" }]
        },
        { role: "tool", toolCallId: "call_0", content: "{\"entries\":[]}" }
      ],
      tools: [
        {
          name: "read_file",
          description: "Read a file",
          parameters: {
            type: "object",
            properties: { relativePath: { type: "string" } },
            required: ["relativePath"],
            additionalProperties: false
          }
        }
      ]
    });

    expect(mocks.openAiCtor).toHaveBeenCalledWith({
      apiKey: "test-key",
      baseURL: "http://provider.test/v1"
    });
    expect(mocks.chatCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "test-model",
        tool_choice: "auto",
        max_tokens: 320,
        messages: expect.arrayContaining([
          expect.objectContaining({ role: "assistant", tool_calls: expect.any(Array) }),
          expect.objectContaining({ role: "tool", tool_call_id: "call_0" })
        ]),
        tools: [
          expect.objectContaining({
            type: "function",
            function: expect.objectContaining({ name: "read_file" })
          })
        ]
      })
    );
    expect(result).toEqual({
      content: "Done",
      toolCalls: [{ id: "call_1", name: "read_file", arguments: "{\"relativePath\":\"tasks.md\"}" }]
    });
  });

  it("omits tool_choice when no tools are sent", async () => {
    const provider = new OpenAiCompatibleAssistantProvider({
      apiKey: "test-key",
      baseURL: "http://provider.test/v1",
      modelName: "test-model",
      providerName: "openai"
    });

    await provider.complete({
      temperature: 0,
      maxTokens: 320,
      toolChoice: "none",
      messages: [{ role: "user", content: "Hello" }]
    });

    expect(mocks.chatCreate).toHaveBeenCalledWith(
      expect.not.objectContaining({
        tool_choice: expect.anything()
      })
    );
  });

  it("returns a clear auth error when OpenAI rejects the API key", async () => {
    mocks.chatCreate.mockRejectedValue({ status: 401, message: "Incorrect API key provided" });
    const provider = new OpenAiCompatibleAssistantProvider({
      apiKey: "bad-key",
      modelName: "test-model",
      providerName: "openai"
    });

    await expect(
      provider.complete({
        temperature: 0,
        maxTokens: 320,
        messages: [{ role: "user", content: "Hello" }]
      })
    ).rejects.toMatchObject({
      statusCode: 401,
      message: "OpenAI rejected the assistant API key. Check ASSISTANT_API_KEY."
    });
  });
});
