import type { InlineTaskDraft, TaskPriority } from "../../types/task.types";

export type InlineCreateTag = {
  title: string;
  hex: string;
};

export type ActiveTagToken = {
  start: number;
  query: string;
};

export function findActiveTagToken(title: string): ActiveTagToken | null {
  const match = /(^|\s)#([^#]*)$/.exec(title);
  if (!match || match.index === undefined) {
    return null;
  }

  return {
    start: match.index + match[1].length,
    query: match[2]
  };
}

export function getMatchingTags(tags: InlineCreateTag[], query: string): InlineCreateTag[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return tags;
  }

  return tags.filter((tag) => tag.title.trim().toLowerCase().includes(normalizedQuery));
}

function escapeRegularExpression(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function hasTagToken(title: string, tag: InlineCreateTag): boolean {
  const pattern = new RegExp(`(^|\\s)#${escapeRegularExpression(tag.title.trim())}(?=\\s|$)`, "i");
  return pattern.test(title);
}

function removeTagToken(title: string, tag: InlineCreateTag): string | null {
  if (!hasTagToken(title, tag)) {
    return null;
  }

  const pattern = new RegExp(`(^|\\s)#${escapeRegularExpression(tag.title.trim())}(?=\\s|$)`, "i");
  return title.replace(pattern, " ").replace(/\s+/g, " ").trim();
}

function findFirstConfiguredTag(title: string, tags: InlineCreateTag[]): InlineCreateTag | undefined {
  let firstMatch: { tag: InlineCreateTag; start: number } | undefined;

  for (const tag of tags) {
    const pattern = new RegExp(`(^|\\s)#${escapeRegularExpression(tag.title.trim())}(?=\\s|$)`, "i");
    const match = pattern.exec(title);
    if (!match || match.index === undefined) {
      continue;
    }

    const start = match.index + match[1].length;
    if (!firstMatch || start < firstMatch.start
      || (start === firstMatch.start && tag.title.trim().length > firstMatch.tag.title.trim().length)) {
      firstMatch = { tag, start };
    }
  }

  return firstMatch?.tag;
}

export function prepareInlineTask(
  title: string,
  priority: TaskPriority,
  tags: InlineCreateTag[]
): InlineTaskDraft {
  const matchedTag = findFirstConfiguredTag(title, tags);

  if (!matchedTag) {
    return { title: title.trim(), priority };
  }

  const titleWithoutTag = removeTagToken(title, matchedTag);

  return {
    title: titleWithoutTag ?? title.trim(),
    priority,
    tag: matchedTag.title
  };
}
