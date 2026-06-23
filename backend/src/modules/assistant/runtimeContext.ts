import { getAssistantTimeZone } from "./modelConfig.js";

const WEEKDAY_INDEX_BY_NAME: Record<string, number> = {
  monday: 0,
  tuesday: 1,
  wednesday: 2,
  thursday: 3,
  friday: 4,
  saturday: 5,
  sunday: 6
};

export type ResolvedDateReference = {
  phrase: string;
  label: string;
  startDate: string;
  endDate?: string;
  ambiguous: boolean;
};

export type RuntimeTemporalContext = {
  nowIso: string;
  localDate: string;
  localTime: string;
  timezone: string;
  weekday: string;
  resolvedDates: ResolvedDateReference[];
  retrievalDateQueries: string[];
};

type LocalDateParts = {
  year: number;
  month: number;
  day: number;
  weekday: string;
  hour: number;
  minute: number;
  second: number;
};

function isoFromParts(parts: { year: number; month: number; day: number }): string {
  const month = String(parts.month).padStart(2, "0");
  const day = String(parts.day).padStart(2, "0");
  return `${parts.year}-${month}-${day}`;
}

function parseIsoDate(dateIso: string): Date {
  return new Date(`${dateIso}T00:00:00.000Z`);
}

function addDays(dateIso: string, days: number): string {
  const date = parseIsoDate(dateIso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getLocalDateParts(now: Date, timeZone: string): LocalDateParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });

  const parts = formatter.formatToParts(now);
  const readNumber = (type: Intl.DateTimeFormatPartTypes): number => {
    const value = parts.find((part) => part.type === type)?.value ?? "";
    return Number(value);
  };
  const weekday = parts.find((part) => part.type === "weekday")?.value ?? "";

  return {
    year: readNumber("year"),
    month: readNumber("month"),
    day: readNumber("day"),
    weekday,
    hour: readNumber("hour"),
    minute: readNumber("minute"),
    second: readNumber("second")
  };
}

function toWeekdayIndex(weekdayName: string): number {
  const normalized = weekdayName.trim().toLowerCase();
  return WEEKDAY_INDEX_BY_NAME[normalized] ?? 0;
}

function resolveTodayRelatedReferences(message: string, localDate: string): ResolvedDateReference[] {
  const references: ResolvedDateReference[] = [];
  const lowerMessage = message.toLowerCase();

  if (/\btoday\b/.test(lowerMessage)) {
    references.push({
      phrase: "today",
      label: "today",
      startDate: localDate,
      ambiguous: false
    });
  }

  if (/\btomorrow\b/.test(lowerMessage)) {
    references.push({
      phrase: "tomorrow",
      label: "tomorrow",
      startDate: addDays(localDate, 1),
      ambiguous: false
    });
  }

  if (/\byesterday\b/.test(lowerMessage)) {
    references.push({
      phrase: "yesterday",
      label: "yesterday",
      startDate: addDays(localDate, -1),
      ambiguous: false
    });
  }

  return references;
}

function resolveWeekRangeReferences(message: string, localDate: string, currentWeekdayIndex: number): ResolvedDateReference[] {
  const references: ResolvedDateReference[] = [];
  const lowerMessage = message.toLowerCase();
  const startOfCurrentWeek = addDays(localDate, -currentWeekdayIndex);

  if (/\bnext week\b/.test(lowerMessage)) {
    const start = addDays(startOfCurrentWeek, 7);
    references.push({
      phrase: "next week",
      label: "next week",
      startDate: start,
      endDate: addDays(start, 6),
      ambiguous: false
    });
  }

  if (/\bthis weekend\b/.test(lowerMessage)) {
    const saturday = addDays(startOfCurrentWeek, 5);
    references.push({
      phrase: "this weekend",
      label: "this weekend",
      startDate: saturday,
      endDate: addDays(saturday, 1),
      ambiguous: false
    });
  }

  return references;
}

function resolveWeekdayReferences(message: string, currentWeekdayIndex: number, localDate: string): ResolvedDateReference[] {
  const references: ResolvedDateReference[] = [];
  const matcher = /\b(next\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi;
  let match: RegExpExecArray | null;

  while ((match = matcher.exec(message)) !== null) {
    const usesNext = Boolean(match[1]);
    const weekday = match[2].toLowerCase();
    const targetIndex = WEEKDAY_INDEX_BY_NAME[weekday];
    const baseDelta = (targetIndex - currentWeekdayIndex + 7) % 7;
    const delta = usesNext ? baseDelta + 7 : baseDelta;
    const startDate = addDays(localDate, delta);
    const label = usesNext ? `next ${weekday}` : weekday;

    references.push({
      phrase: match[0],
      label,
      startDate,
      ambiguous: !usesNext && baseDelta === 0
    });
  }

  return references;
}

function dedupeResolvedDates(references: ResolvedDateReference[]): ResolvedDateReference[] {
  const seen = new Set<string>();
  const deduped: ResolvedDateReference[] = [];

  for (const reference of references) {
    const key = `${reference.label}|${reference.startDate}|${reference.endDate ?? ""}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    deduped.push(reference);
  }

  return deduped;
}

function buildRetrievalDateQueries(resolvedDates: ResolvedDateReference[]): string[] {
  const queries = new Set<string>();

  for (const reference of resolvedDates) {
    queries.add(reference.startDate);
    queries.add(`date=${reference.startDate}`);

    if (reference.endDate) {
      const start = parseIsoDate(reference.startDate);
      const end = parseIsoDate(reference.endDate);
      for (let current = new Date(start); current <= end; current.setUTCDate(current.getUTCDate() + 1)) {
        const iso = current.toISOString().slice(0, 10);
        queries.add(iso);
        queries.add(`date=${iso}`);
      }
    }
  }

  return Array.from(queries);
}

export function buildRuntimeTemporalContext(message: string, now = new Date()): RuntimeTemporalContext {
  const timeZone = getAssistantTimeZone();
  const localParts = getLocalDateParts(now, timeZone);
  const localDate = isoFromParts(localParts);
  const localTime = `${String(localParts.hour).padStart(2, "0")}:${String(localParts.minute).padStart(2, "0")}:${String(
    localParts.second
  ).padStart(2, "0")}`;
  const weekday = localParts.weekday;
  const currentWeekdayIndex = toWeekdayIndex(weekday);

  const resolvedDates = dedupeResolvedDates([
    ...resolveTodayRelatedReferences(message, localDate),
    ...resolveWeekRangeReferences(message, localDate, currentWeekdayIndex),
    ...resolveWeekdayReferences(message, currentWeekdayIndex, localDate)
  ]);

  return {
    nowIso: now.toISOString(),
    localDate,
    localTime,
    timezone: timeZone,
    weekday,
    resolvedDates,
    retrievalDateQueries: buildRetrievalDateQueries(resolvedDates)
  };
}

function renderResolvedDate(reference: ResolvedDateReference): string {
  if (reference.endDate) {
    return `${reference.label} -> ${reference.startDate} to ${reference.endDate}${reference.ambiguous ? " (ambiguous)" : ""}`;
  }
  return `${reference.label} -> ${reference.startDate}${reference.ambiguous ? " (ambiguous)" : ""}`;
}

export function buildRuntimeContextInstruction(context: RuntimeTemporalContext): string {
  const resolvedLines = context.resolvedDates.length
    ? context.resolvedDates.map((reference) => `- ${renderResolvedDate(reference)}`).join("\n")
    : "- none";
  const queryLines = context.retrievalDateQueries.length
    ? context.retrievalDateQueries.map((query) => `- ${query}`).join("\n")
    : "- none";

  return [
    "Runtime temporal context:",
    `- now_utc: ${context.nowIso}`,
    `- local_timezone: ${context.timezone}`,
    `- local_date: ${context.localDate}`,
    `- local_time: ${context.localTime}`,
    `- local_weekday: ${context.weekday}`,
    "- resolved_temporal_phrases:",
    resolvedLines,
    "- retrieval_date_queries:",
    queryLines,
    "Apply these resolved dates before searching or answering schedule questions."
  ].join("\n");
}
