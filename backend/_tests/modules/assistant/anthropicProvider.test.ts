import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  anthropicCtor: vi.fn(),
  messagesCreate: vi.fn()
}));

vi.mock("@anthropic-ai/sdk", () => {
  class AnthropicMock {
    messages = {
      create: mocks.messagesCreate
    };

    constructor(options: unknown) {
      mocks.anthropicCtor(options);
    }
  }

  return { default: AnthropicMock };
});

import { AnthropicAssistantProvider } from "../../../src/modules/assistant/providers/anthropicProvider.js";

describe("AnthropicAssistantProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.messagesCreate.mockResolvedValue({
      content: [
        { type: "text", text: "Reading tasks." },
        {
          type: "tool_use",
          id: "toolu_1",
          name: "read_file",
          input: { relativePath: "tasks.md" }
        }
      ]
    });
  });

  it("maps Tasky assistant messages and grouped tool results to Anthropic Messages", async () => {
    const provider = new AnthropicAssistantProvider({
      apiKey: "anthropic-key",
      baseURL: "http://anthropic.test",
      modelName: "claude-test"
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
          toolCalls: [
            { id: "toolu_0", name: "list_dir", arguments: "{}" },
            { id: "toolu_1", name: "read_file", arguments: "{\"relativePath\":\"tasks.md\"}" }
          ]
        },
        { role: "tool", toolCallId: "toolu_0", content: "{\"entries\":[\"tasks.md\"]}" },
        { role: "tool", toolCallId: "toolu_1", content: "{\"content\":\"- [ ] A\"}" }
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

    expect(mocks.anthropicCtor).toHaveBeenCalledWith({
      apiKey: "anthropic-key",
      baseURL: "http://anthropic.test"
    });
    expect(mocks.messagesCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "claude-test",
        max_tokens: 320,
        tool_choice: { type: "auto" },
        messages: expect.arrayContaining([
          expect.objectContaining({
            role: "assistant",
            content: expect.arrayContaining([expect.objectContaining({ type: "tool_use", id: "toolu_0" })])
          }),
          expect.objectContaining({
            role: "user",
            content: [
              expect.objectContaining({ type: "tool_result", tool_use_id: "toolu_0" }),
              expect.objectContaining({ type: "tool_result", tool_use_id: "toolu_1" })
            ]
          })
        ])
      })
    );
    expect(result).toEqual({
      content: "Reading tasks.",
      toolCalls: [{ id: "toolu_1", name: "read_file", arguments: "{\"relativePath\":\"tasks.md\"}" }]
    });
  });
});
