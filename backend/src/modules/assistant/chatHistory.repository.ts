import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { getAssistantVaultRoot } from "../../shared/config/environment.js";
import { NotFoundError } from "../../shared/http/httpError.js";
import type { AssistantMessage } from "./providers/assistantProvider.js";

const ASSISTANT_DIRECTORY = "assistant";
const MAX_HISTORY_MESSAGES = 24;
const CHAT_ID_PATTERN = /^[a-zA-Z0-9_-]{1,120}$/;

export type ChatHistoryMessage = {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
};

type StoredChatHistory = {
  chatId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  entries: ChatHistoryMessage[];
};

function getVaultRoot(): string {
  return getAssistantVaultRoot();
}

function slugifyTitle(value: string): string {
  const normalized = value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return normalized || "chat";
}

function buildChatTitleFromMessage(message?: string): string {
  const trimmed = message?.trim() ?? "";
  if (!trimmed) {
    return "New chat";
  }
  return trimmed.slice(0, 80);
}

function buildDescriptiveChatId(message?: string): string {
  const slug = slugifyTitle(buildChatTitleFromMessage(message)).slice(0, 48);
  const now = new Date();
  const dateStamp = [
    now.getUTCFullYear(),
    String(now.getUTCMonth() + 1).padStart(2, "0"),
    String(now.getUTCDate()).padStart(2, "0")
  ].join("");
  const shortId = randomUUID().split("-")[0];
  return `${dateStamp}-${slug}-${shortId}`;
}

function normalizeChatId(rawChatId?: string, message?: string): string {
  const candidate = rawChatId?.trim();
  if (!candidate) {
    return buildDescriptiveChatId(message);
  }
  if (!CHAT_ID_PATTERN.test(candidate)) {
    throw new Error("Invalid chatId");
  }
  return candidate;
}

function getChatFilePath(chatId: string): string {
  const vaultRoot = getVaultRoot();
  const filePath = path.resolve(vaultRoot, ASSISTANT_DIRECTORY, `${chatId}.md`);
  const relative = path.relative(vaultRoot, filePath);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error("Path traversal is not allowed");
  }
  return filePath;
}

function buildInitialMarkdown(chatId: string, title: string, nowIso: string): string {
  return [
    "# Assistant Chat History",
    "",
    `chatId: ${chatId}`,
    `title: ${title}`,
    `createdAt: ${nowIso}`,
    `updatedAt: ${nowIso}`,
    "",
    "```json",
    "[]",
    "```",
    ""
  ].join("\n");
}

function parseHeaderValue(content: string, field: string): string | null {
  const escaped = field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = content.match(new RegExp(`^${escaped}:\\s*(.+)$`, "m"));
  return match?.[1]?.trim() || null;
}

function parseStoredHistory(rawContent: string, chatId: string, fallbackTitle?: string): StoredChatHistory {
  const createdAt = parseHeaderValue(rawContent, "createdAt") ?? new Date().toISOString();
  const updatedAt = parseHeaderValue(rawContent, "updatedAt") ?? createdAt;
  const explicitTitle = parseHeaderValue(rawContent, "title");
  const jsonBlockMatch = rawContent.match(/```json\s*([\s\S]*?)```/i);
  if (!jsonBlockMatch) {
    return {
      chatId,
      title: explicitTitle ?? fallbackTitle ?? "New chat",
      createdAt,
      updatedAt,
      entries: []
    };
  }

  try {
    const parsed = JSON.parse(jsonBlockMatch[1]) as unknown;
    if (!Array.isArray(parsed)) {
      return {
        chatId,
        title: explicitTitle ?? fallbackTitle ?? "New chat",
        createdAt,
        updatedAt,
        entries: []
      };
    }

    const entries = parsed
      .filter((entry): entry is ChatHistoryMessage => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
          return false;
        }

        const role = (entry as { role?: unknown }).role;
        const content = (entry as { content?: unknown }).content;
        const timestamp = (entry as { timestamp?: unknown }).timestamp;

        return (
          (role === "user" || role === "assistant") &&
          typeof content === "string" &&
          content.trim().length > 0 &&
          typeof timestamp === "string"
        );
      })
      .map((entry) => ({
        role: entry.role,
        content: entry.content,
        timestamp: entry.timestamp
      }));

    const firstUserMessage = entries.find((entry) => entry.role === "user")?.content;
    return {
      chatId,
      title: explicitTitle ?? fallbackTitle ?? buildChatTitleFromMessage(firstUserMessage),
      createdAt,
      updatedAt,
      entries
    };
  } catch {
    return {
      chatId,
      title: explicitTitle ?? fallbackTitle ?? "New chat",
      createdAt,
      updatedAt,
      entries: []
    };
  }
}

function renderMarkdown(history: StoredChatHistory): string {
  return [
    "# Assistant Chat History",
    "",
    `chatId: ${history.chatId}`,
    `title: ${history.title}`,
    `createdAt: ${history.createdAt}`,
    `updatedAt: ${history.updatedAt}`,
    "",
    "```json",
    JSON.stringify(history.entries, null, 2),
    "```",
    ""
  ].join("\n");
}

async function ensureChatFile(chatId: string, title: string): Promise<void> {
  const filePath = getChatFilePath(chatId);
  const directoryPath = path.dirname(filePath);
  await mkdir(directoryPath, { recursive: true });

  try {
    await readFile(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
    const nowIso = new Date().toISOString();
    await writeFile(filePath, buildInitialMarkdown(chatId, title, nowIso), "utf8");
  }
}

async function writeWithBackup(filePath: string, content: string): Promise<void> {
  let previousContent: string | null = null;
  try {
    previousContent = await readFile(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }

  if (previousContent !== null) {
    await writeFile(`${filePath}.bak`, previousContent, "utf8");
  }

  await writeFile(filePath, content, "utf8");
}

export type ChatSummary = {
  chatId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
};

export type LoadChatHistoryOptions = {
  seedMessage?: string;
};

export async function loadChatHistory(rawChatId?: string, options?: LoadChatHistoryOptions): Promise<StoredChatHistory> {
  const fallbackTitle = buildChatTitleFromMessage(options?.seedMessage);
  const chatId = normalizeChatId(rawChatId, options?.seedMessage);
  await ensureChatFile(chatId, fallbackTitle);
  const filePath = getChatFilePath(chatId);
  const content = await readFile(filePath, "utf8");
  return parseStoredHistory(content, chatId, fallbackTitle);
}

export async function loadExistingChatHistory(chatId: string): Promise<StoredChatHistory> {
  const normalizedChatId = normalizeChatId(chatId);
  const filePath = getChatFilePath(normalizedChatId);
  try {
    const content = await readFile(filePath, "utf8");
    return parseStoredHistory(content, normalizedChatId);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new NotFoundError("Chat not found");
    }
    throw error;
  }
}

export async function deleteChatHistory(chatId: string): Promise<void> {
  const normalizedChatId = normalizeChatId(chatId);
  const filePath = getChatFilePath(normalizedChatId);

  try {
    await readFile(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new NotFoundError("Chat not found");
    }
    throw error;
  }

  await rm(filePath);
  await rm(`${filePath}.bak`, { force: true });
}

export async function appendChatExchange(chatId: string, userMessage: string, assistantReply: string): Promise<void> {
  const filePath = getChatFilePath(chatId);
  await ensureChatFile(chatId, buildChatTitleFromMessage(userMessage));

  const content = await readFile(filePath, "utf8");
  const parsed = parseStoredHistory(content, chatId);
  const updatedAt = new Date().toISOString();
  const title = parsed.entries.length ? parsed.title : buildChatTitleFromMessage(userMessage);

  parsed.entries.push(
    { role: "user", content: userMessage, timestamp: updatedAt },
    { role: "assistant", content: assistantReply, timestamp: updatedAt }
  );
  parsed.title = title;
  parsed.updatedAt = updatedAt;

  const nextContent = renderMarkdown(parsed);
  await writeWithBackup(filePath, nextContent);
}

export async function listChatSummaries(): Promise<ChatSummary[]> {
  const assistantDirectoryPath = path.resolve(getVaultRoot(), ASSISTANT_DIRECTORY);
  await mkdir(assistantDirectoryPath, { recursive: true });
  const entries = await readdir(assistantDirectoryPath, { withFileTypes: true });

  const summaries: ChatSummary[] = [];
  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }
    if (!entry.name.endsWith(".md") || entry.name.endsWith(".md.bak")) {
      continue;
    }

    const chatId = entry.name.slice(0, -3);
    if (!CHAT_ID_PATTERN.test(chatId)) {
      continue;
    }

    const chat = await loadChatHistory(chatId);
    summaries.push({
      chatId: chat.chatId,
      title: chat.title,
      createdAt: chat.createdAt,
      updatedAt: chat.updatedAt,
      messageCount: chat.entries.length
    });
  }

  return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function toAssistantHistoryMessages(entries: ChatHistoryMessage[]): AssistantMessage[] {
  const trimmed = entries.slice(-MAX_HISTORY_MESSAGES);
  return trimmed.map((entry) => ({
    role: entry.role,
    content: entry.content
  }));
}
