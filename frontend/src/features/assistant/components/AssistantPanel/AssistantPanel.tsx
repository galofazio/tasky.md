import type { FormEvent, MouseEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { feedbackMessages } from "../../../../shared/feedback/messages";
import { usePresence } from "../../../../shared/hooks/usePresence";
import { assistantApi } from "../../api/assistantApi";
import type { AssistantChatResponse, AssistantChatSummary } from "../../types/assistant.types";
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
  onChatDeleted?: (message: string) => void;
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
    minute: "2-digit",
    hour12: false
  });
}

export function AssistantPanel({ onTasksMutated, onChatDeleted }: AssistantPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [draft, setDraft] = useState("");
  const [chatId, setChatId] = useState<string | undefined>(undefined);
  const [chatTitle, setChatTitle] = useState("New chat");
  const [chats, setChats] = useState<AssistantChatSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingChats, setLoadingChats] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [deletingChatId, setDeletingChatId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [error, setError] = useState("");
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const historyMenuRef = useRef<HTMLDivElement | null>(null);
  const historyPresence = usePresence(historyOpen ? true : null, 200);

  useEffect(() => {
    if (!messagesContainerRef.current) {
      return;
    }

    messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
  }, [loading, messages]);

  useEffect(() => {
    void loadChats();
  }, []);

  useEffect(() => {
    if (!historyOpen) {
      return;
    }

    function handleDocumentMouseDown(event: MouseEvent) {
      if (!historyMenuRef.current?.contains(event.target as Node)) {
        setHistoryOpen(false);
      }
    }

    function handleDocumentKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setHistoryOpen(false);
      }
    }

    document.addEventListener("mousedown", handleDocumentMouseDown);
    document.addEventListener("keydown", handleDocumentKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleDocumentMouseDown);
      document.removeEventListener("keydown", handleDocumentKeyDown);
    };
  }, [historyOpen]);

  useEffect(() => {
    if (!composerRef.current) {
      return;
    }

    composerRef.current.style.height = "auto";
    const nextHeight = Math.min(composerRef.current.scrollHeight, 180);
    composerRef.current.style.height = `${Math.max(nextHeight, 26)}px`;
  }, [draft]);

  async function loadChats(preferredChatId?: string) {
    setLoadingChats(true);
    try {
      const response = await assistantApi.listChats();
      setChats(response.chats);

      const storedChatId = preferredChatId ?? chatId;
      const selectedChat = storedChatId ? response.chats.find((chat) => chat.chatId === storedChatId) : undefined;

      if (selectedChat && selectedChat.chatId !== chatId) {
        await selectChat(selectedChat.chatId, selectedChat.title);
      } else if (!selectedChat && !chatId) {
        setChatTitle("New chat");
        setMessages(INITIAL_MESSAGES);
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
      const response = await assistantApi.getChatHistory(nextChatId);
      setChatId(response.chatId);
      setChatTitle(response.chatTitle || knownTitle || "Chat");
      setHistoryOpen(false);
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
    setHistoryOpen(false);
  }

  async function deleteChat(targetChatId: string) {
    if (loading || loadingHistory || deletingChatId) {
      return;
    }

    setDeletingChatId(targetChatId);
    setError("");
    try {
      await assistantApi.deleteChat(targetChatId);
      setChats((current) => current.filter((chat) => chat.chatId !== targetChatId));
      if (targetChatId === chatId) {
        setChatId(undefined);
        setChatTitle("New chat");
        setMessages(INITIAL_MESSAGES);
      }
      onChatDeleted?.(feedbackMessages.assistantChatDeleted);
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setDeletingChatId(null);
    }
  }

  function handleHistoryItemClick(event: MouseEvent<HTMLButtonElement>, chat: AssistantChatSummary): void {
    if ((event.target as HTMLElement).closest("[data-history-action='delete']")) {
      void deleteChat(chat.chatId);
      return;
    }

    void selectChat(chat.chatId, chat.title);
  }

  async function submitDraftMessage() {
    const message = draft.trim();

    if (!message || loading || loadingHistory) {
      return;
    }

    setDraft("");
    setError("");
    setMessages((current) => [...current, { role: "user", content: message }]);
    setLoading(true);

    try {
      const response = await assistantApi.chat(message, chatId);
      if (response.chatId !== chatId) {
        setChatId(response.chatId);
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitDraftMessage();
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
        <div className="assistant-title-menu" ref={historyMenuRef}>
          <button
            className="assistant-title-button"
            type="button"
            aria-haspopup="menu"
            aria-expanded={historyOpen}
            onClick={() => setHistoryOpen((current) => !current)}
            disabled={loadingHistory}
          >
            <span>{chatTitle}</span>
            <span className="assistant-title-chevron" aria-hidden="true" />
          </button>

          {historyPresence.value ? (
            <div className="assistant-history-menu custom-scrollbar" data-presence={historyPresence.state} role="menu">
              {loadingChats ? <p className="assistant-history-empty muted">Loading chats...</p> : null}
              {!loadingChats && !chats.length ? <p className="assistant-history-empty muted">No chats yet.</p> : null}
              {chats.map((chat) => (
                <button
                  key={chat.chatId}
                  className={`assistant-history-item ${chat.chatId === chatId ? "active" : ""}`}
                  type="button"
                  role="menuitem"
                  onClick={(event) => handleHistoryItemClick(event, chat)}
                  disabled={loading || loadingHistory || deletingChatId === chat.chatId}
                >
                  <span className="assistant-history-text">
                    <span className="assistant-chat-title">{chat.title}</span>
                    <span className="assistant-chat-meta">{formatChatTimestamp(chat.updatedAt)}</span>
                  </span>
                  <span className="assistant-history-delete" data-history-action="delete" title="Delete chat">
                    Delete
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <button className="secondary-button" type="button" onClick={startNewChat} disabled={loading || loadingHistory}>
          New chat
        </button>
      </header>

      <div className="assistant-workspace">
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
            <div className="assistant-input-shell">
              <textarea
                ref={composerRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void submitDraftMessage();
                  }
                }}
                placeholder="Ask about your notes or request an edit..."
                rows={1}
                disabled={loading || loadingHistory}
              />
              <button className="primary-button assistant-send-button" type="submit" disabled={loading || loadingHistory || !draft.trim()}>
                Send
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
