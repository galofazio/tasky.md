import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../api";
import type { AssistantChatResponse } from "../../types";
import "./AssistantPanel.css";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  resolvedDates?: AssistantChatResponse["resolvedDates"];
  durationMs?: number;
};

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    role: "assistant",
    content: "Ask me anything about your vault. I can inspect files, answer questions, and apply minimal edits."
  }
];

type AssistantPanelProps = {
  onTasksMutated?: () => Promise<void> | void;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Assistant request failed";
}

export function AssistantPanel({ onTasksMutated }: AssistantPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!messagesContainerRef.current) {
      return;
    }

    messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
  }, [loading, messages]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();

    if (!message || loading) {
      return;
    }

    setDraft("");
    setError("");
    setMessages((current) => [...current, { role: "user", content: message }]);
    setLoading(true);

    try {
      const response = await api.chatWithAssistant(message);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: response.reply,
          resolvedDates: response.resolvedDates,
          durationMs: response.durationMs
        }
      ]);

      if (response.didMutateTasks) {
        await onTasksMutated?.();
      }
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setLoading(false);
    }
  }

  function formatDurationSeconds(durationMs?: number): string {
    if (typeof durationMs !== "number") {
      return "";
    }

    return ` (${(durationMs / 1000).toFixed(1)} s)`;
  }

  return (
    <section className="panel assistant-panel">
      <header className="assistant-header">
        <h2>Assistant</h2>
      </header>

      <div className="assistant-messages" ref={messagesContainerRef}>
        {messages.map((message, index) => (
          <article key={`${message.role}-${index}`} className={`assistant-message assistant-message-${message.role}`}>
            {message.role === "assistant" && message.resolvedDates?.length ? (
              <p className="assistant-resolution-note">
                {message.resolvedDates
                  .map((resolvedDate) =>
                    resolvedDate.endDate
                      ? `${resolvedDate.label} -> ${resolvedDate.startDate} to ${resolvedDate.endDate}${
                          formatDurationSeconds(message.durationMs)
                        }`
                      : `${resolvedDate.label} -> ${resolvedDate.startDate}${
                          formatDurationSeconds(message.durationMs)
                        }`
                  )
                  .join(" | ")}
              </p>
            ) : null}
            <p>{message.content}</p>
          </article>
        ))}
        {loading ? <div className="assistant-loading muted">Thinking...</div> : null}
      </div>

      {error ? <div className="assistant-error">{error}</div> : null}

      <form className="assistant-form" onSubmit={(event) => void handleSubmit(event)}>
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ask about your notes or request an edit..."
          rows={3}
          disabled={loading}
        />
        <button className="primary-button" type="submit" disabled={loading || !draft.trim()}>
          Send
        </button>
      </form>
    </section>
  );
}
