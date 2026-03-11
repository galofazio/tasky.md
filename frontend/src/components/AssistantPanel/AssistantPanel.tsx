import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../api";
import type { AssistantChatResponse, AssistantChatSummary } from "../../types";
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
const CHAT_ID_STORAGE_KEY = "tasky.assistant.chatId";

type AssistantPanelProps = {
  onTasksMutated?: () => Promise<void> | void;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Assistant request failed";
}

function formatChatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function AssistantPanel({ onTasksMutated }: AssistantPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [draft, setDraft] = useState("");
  const [chatId, setChatId] = useState<string | undefined>(() => sessionStorage.getItem(CHAT_ID_STORAGE_KEY) ?? undefined);
  const [chatTitle, setChatTitle] = useState("New chat");
  const [chats, setChats] = useState<AssistantChatSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingChats, setLoadingChats] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState("");
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!messagesContainerRef.current) {
      return;
    }

    messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
  }, [loading, messages]);

  useEffect(() => {
    void loadChats();
  }, []);

  async function loadChats(preferredChatId?: string) {
    setLoadingChats(true);
    try {
      const response = await api.getAssistantChats();
      setChats(response.chats);

      const storedChatId = preferredChatId ?? chatId;
      const selectedChat = storedChatId
        ? response.chats.find((chat) => chat.chatId === storedChatId)
        : response.chats[0];

      if (selectedChat && selectedChat.chatId !== chatId) {
        await selectChat(selectedChat.chatId, selectedChat.title);
      } else if (!selectedChat && !chatId) {
        setChatTitle("New chat");
      }
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setLoadingChats(false);
    }
  }

  async function selectChat(nextChatId: string, knownTitle?: string) {
    if (loading || loadingHistory) {
      return;
    }

    setLoadingHistory(true);
    setError("");
    try {
      const response = await api.getAssistantChatHistory(nextChatId);
      setChatId(response.chatId);
      setChatTitle(response.chatTitle || knownTitle || "Chat");
      sessionStorage.setItem(CHAT_ID_STORAGE_KEY, response.chatId);
      setMessages(
        response.messages.length
          ? response.messages.map((message) => ({ role: message.role, content: message.content }))
          : INITIAL_MESSAGES
      );
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setLoadingHistory(false);
    }
  }

  function startNewChat() {
    setChatId(undefined);
    setChatTitle("New chat");
    setMessages(INITIAL_MESSAGES);
    setError("");
    sessionStorage.removeItem(CHAT_ID_STORAGE_KEY);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();

    if (!message || loading || loadingHistory) {
      return;
    }

    setDraft("");
    setError("");
    setMessages((current) => [...current, { role: "user", content: message }]);
    setLoading(true);

    try {
      const response = await api.chatWithAssistant(message, chatId);
      if (response.chatId !== chatId) {
        setChatId(response.chatId);
        sessionStorage.setItem(CHAT_ID_STORAGE_KEY, response.chatId);
      }
      setChatTitle(response.chatTitle || chatTitle);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: response.reply,
          resolvedDates: response.resolvedDates,
          durationMs: response.durationMs
        }
      ]);
      await loadChats(response.chatId);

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
        <h2>Assistant - {chatTitle}</h2>
        <button className="secondary-button" type="button" onClick={startNewChat} disabled={loading || loadingHistory}>
          New chat
        </button>
      </header>

      <div className="assistant-workspace">
        <aside className="assistant-chats">
          <h3>History</h3>
          {loadingChats ? <p className="muted">Loading chats...</p> : null}
          {!loadingChats && !chats.length ? <p className="muted">No chats yet.</p> : null}
          <div className="assistant-chat-list">
            {chats.map((chat) => (
              <button
                key={chat.chatId}
                className={`assistant-chat-item ${chat.chatId === chatId ? "active" : ""}`}
                type="button"
                onClick={() => void selectChat(chat.chatId, chat.title)}
                disabled={loading || loadingHistory}
              >
                <span className="assistant-chat-title">{chat.title}</span>
                <span className="assistant-chat-meta">{formatChatTimestamp(chat.updatedAt)}</span>
              </button>
            ))}
          </div>
        </aside>

        <div className="assistant-thread">
          <div className="assistant-messages" ref={messagesContainerRef}>
            {messages.map((message, index) => (
              <article key={`${message.role}-${index}`} className={`assistant-message assistant-message-${message.role}`}>
                {message.role === "assistant" && message.resolvedDates?.length ? (
                  <p className="assistant-resolution-note">
                    {message.resolvedDates
                      .map((resolvedDate) =>
                        resolvedDate.endDate
                          ? `${resolvedDate.label} -> ${resolvedDate.startDate} to ${resolvedDate.endDate}${formatDurationSeconds(
                              message.durationMs
                            )}`
                          : `${resolvedDate.label} -> ${resolvedDate.startDate}${formatDurationSeconds(message.durationMs)}`
                      )
                      .join(" | ")}
                  </p>
                ) : null}
                <p>{message.content}</p>
              </article>
            ))}
            {loadingHistory ? <div className="assistant-loading muted">Loading chat...</div> : null}
            {loading ? <div className="assistant-loading muted">Thinking...</div> : null}
          </div>

          {error ? <div className="assistant-error">{error}</div> : null}

          <form className="assistant-form" onSubmit={(event) => void handleSubmit(event)}>
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about your notes or request an edit..."
              rows={3}
              disabled={loading || loadingHistory}
            />
            <button className="primary-button" type="submit" disabled={loading || loadingHistory || !draft.trim()}>
              Send
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
