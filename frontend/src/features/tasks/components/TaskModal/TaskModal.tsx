import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { TagSetting } from "../../../settings";
import type { Task, TaskPriority, TaskStatus } from "../../types/task.types";
import {
  buildRecurrenceString,
  formatRecurrenceLabel,
  parseRecurrenceString,
  type RecurrenceType,
  type WeekdayToken
} from "../../utils/recurrence";
import { StatusCheckbox } from "../StatusCheckbox/StatusCheckbox";
import { usePresence } from "../../../../shared/hooks/usePresence";
import { validateTaskInput } from "../../utils/taskValidation";
import "./TaskModal.css";

type TaskModalProps = {
  task: Task;
  tags: TagSetting[];
  anchorRect: DOMRect | null;
  onCancel: () => void;
  onSave: (
    task: Task,
    updates: {
      title: string;
      description: string;
      status: TaskStatus;
      date: string;
      time?: string;
      tag?: string;
      recurrence?: string;
      priority: TaskPriority;
    },
    options?: { closeAfterSave?: boolean }
  ) => void;
  onDelete: (task: Task) => void;
  onValidationError: (message: string) => void;
};

const weekdayOrder: WeekdayToken[] = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
const weekdayLabels = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

function parseDateString(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildCalendarDays(year: number, month: number): Array<Date | null> {
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  return Array.from({ length: totalCells }, (_, index) => {
    const dayNumber = index - startOffset + 1;
    if (dayNumber < 1 || dayNumber > daysInMonth) {
      return null;
    }
    return new Date(year, month, dayNumber);
  });
}

function buildTimeOptions(): string[] {
  const options: string[] = [];

  for (let hour = 0; hour < 24; hour += 1) {
    for (let minute = 0; minute < 60; minute += 30) {
      options.push(`${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
    }
  }

  return options;
}

const timeOptions = buildTimeOptions();
type RepeatUnitOption = "day" | "week" | "month" | "year" | "custom";
const recurrenceUnitOptions: RepeatUnitOption[] = ["day", "week", "month", "year", "custom"];
const priorityOptions: Array<{ value: TaskPriority; label: string }> = [
  { value: "low", label: "Low priority" },
  { value: "medium", label: "Medium priority" },
  { value: "high", label: "High priority" }
];

function formatTaskDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "long",
    day: "numeric"
  });
}

function normalizeInterval(value: string): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function getRecurrenceUnit(type: Exclude<RecurrenceType, "none">): "day" | "week" | "month" | "year" {
  if (type === "daily") {
    return "day";
  }
  if (type === "weekly") {
    return "week";
  }
  if (type === "monthly") {
    return "month";
  }
  return "year";
}

function recurrenceUnitToType(unit: Exclude<RepeatUnitOption, "custom">): Exclude<RecurrenceType, "none"> {
  if (unit === "day") {
    return "daily";
  }
  if (unit === "week") {
    return "weekly";
  }
  if (unit === "month") {
    return "monthly";
  }
  return "yearly";
}

function getInitialRepeatUnit(parsedRecurrence: ReturnType<typeof parseRecurrenceString>): RepeatUnitOption {
  if (parsedRecurrence.type === "weekly" && parsedRecurrence.weekdays.length) {
    return "custom";
  }
  if (parsedRecurrence.type === "daily") {
    return "day";
  }
  if (parsedRecurrence.type === "weekly") {
    return "week";
  }
  if (parsedRecurrence.type === "monthly") {
    return "month";
  }
  return "year";
}

export function TaskModal({ task, tags, anchorRect, onCancel, onSave, onDelete, onValidationError }: TaskModalProps) {
  const parsedRecurrence = useMemo(() => parseRecurrenceString(task.recurrence), [task.recurrence]);

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [date, setDate] = useState(task.date);
  const [time, setTime] = useState(task.time ?? "");
  const [tag, setTag] = useState(task.tag ?? "");
  const [priority, setPriority] = useState<TaskPriority>(task.priority ?? "medium");
  const [departingPriority, setDepartingPriority] = useState<TaskPriority | null>(null);
  const [scheduleEditorOpen, setScheduleEditorOpen] = useState(false);
  const [timeMenuOpen, setTimeMenuOpen] = useState(false);
  const [recurrenceUnitMenuOpen, setRecurrenceUnitMenuOpen] = useState(false);
  const [tagEditorOpen, setTagEditorOpen] = useState(false);
  const [repeatEnabled, setRepeatEnabled] = useState(parsedRecurrence.type !== "none");
  const [repeatUnit, setRepeatUnit] = useState<RepeatUnitOption>(() => getInitialRepeatUnit(parsedRecurrence));
  const [recurrenceType, setRecurrenceType] = useState<Exclude<RecurrenceType, "none">>(
    parsedRecurrence.type === "none" ? "daily" : parsedRecurrence.type
  );
  const [recurrenceInterval, setRecurrenceInterval] = useState<number>(parsedRecurrence.interval);
  const [recurrenceWeekdays, setRecurrenceWeekdays] = useState<WeekdayToken[]>(parsedRecurrence.weekdays);
  const [scheduleViewDate, setScheduleViewDate] = useState<Date>(() => parseDateString(task.date));
  const titleRef = useRef<HTMLTextAreaElement | null>(null);
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);
  const modalRef = useRef<HTMLElement | null>(null);
  const priorityAnimationTimerRef = useRef<number | null>(null);
  const schedulePresence = usePresence(scheduleEditorOpen ? true : null, 200);
  const timeMenuPresence = usePresence(timeMenuOpen ? true : null, 180);
  const unitMenuPresence = usePresence(recurrenceUnitMenuOpen ? true : null, 180);
  const repeatPresence = usePresence(repeatEnabled ? true : null, 200);
  const customWeekdaysPresence = usePresence(repeatUnit === "custom" ? true : null, 220);
  const tagMenuPresence = usePresence(tagEditorOpen ? true : null, 180);

  const recurrenceValue = useMemo(
    () =>
      buildRecurrenceString({
        type: repeatEnabled ? recurrenceType : "none",
        interval: recurrenceInterval,
        weekdays: recurrenceWeekdays
      }),
    [recurrenceInterval, recurrenceType, recurrenceWeekdays, repeatEnabled]
  );

  const recurrenceLabel = useMemo(() => formatRecurrenceLabel(recurrenceValue), [recurrenceValue]);
  const recurrenceUnit = repeatUnit === "custom" ? "custom" : getRecurrenceUnit(recurrenceType);
  const isPluralRecurrenceUnit = recurrenceInterval > 1;
  const recurrenceUnitLabel = recurrenceUnit === "custom" ? "custom" : isPluralRecurrenceUnit ? `${recurrenceUnit}s` : recurrenceUnit;
  const priorityLabel = priorityOptions.find((option) => option.value === priority)?.label ?? "Medium priority";
  const departingPriorityLabel = priorityOptions.find((option) => option.value === departingPriority)?.label;
  const selectedTagColor = useMemo(
    () => tags.find((tagOption) => tagOption.title.trim().toLowerCase() === tag.trim().toLowerCase())?.hex,
    [tag, tags]
  );
  const scheduleMonthLabel = useMemo(
    () => scheduleViewDate.toLocaleDateString(undefined, { month: "long", year: "numeric" }),
    [scheduleViewDate]
  );
  const scheduleCalendarDays = useMemo(
    () => buildCalendarDays(scheduleViewDate.getFullYear(), scheduleViewDate.getMonth()),
    [scheduleViewDate]
  );

  const metaText = useMemo(
    () => ({
      time: time || "--:--",
      date: formatTaskDate(date),
      recurrence: recurrenceLabel
    }),
    [date, recurrenceLabel, time]
  );
  const topSummary = useMemo(() => {
    const hasTime = Boolean(time);
    const hasRecurrence = Boolean(recurrenceValue);
    const datePart = hasTime ? `${time}, ${metaText.date}` : metaText.date;

    if (!hasRecurrence) {
      return datePart;
    }

    return `${datePart} | ${metaText.recurrence}`;
  }, [metaText.date, metaText.recurrence, recurrenceValue, time]);

  const gap = 10;
  const viewportPadding = 8;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const modalWidth = Math.min(430, viewportWidth - viewportPadding * 2);

  const baseTop = anchorRect ? anchorRect.top : viewportPadding;
  const preferredRight = anchorRect ? anchorRect.right + gap : viewportPadding;
  const preferredLeft = anchorRect ? anchorRect.left - modalWidth - gap : viewportPadding;

  const left =
    preferredRight + modalWidth <= viewportWidth - viewportPadding
      ? preferredRight
      : Math.max(viewportPadding, preferredLeft);
  const top = Math.min(Math.max(viewportPadding, baseTop), viewportHeight - 320);

  function handleSave(options?: { closeAfterSave?: boolean }) {
    const validationError = validateTaskInput({
      date,
      title,
      time: time.trim() || undefined,
      recurrence: recurrenceValue
    });
    if (validationError) {
      onValidationError(validationError);
      return;
    }
    onSave(
      task,
      {
        title: title.trim(),
        description: description.trim(),
        status,
        date,
        time: time.trim() || undefined,
        tag: tag.trim() || undefined,
        recurrence: recurrenceValue,
        priority
      },
      options
    );
  }

  function getNextStatus(currentStatus: TaskStatus): TaskStatus {
    if (currentStatus === "pending") {
      return "inprogress";
    }
    if (currentStatus === "inprogress") {
      return "completed";
    }
    return "pending";
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      handleSave();
    }
  }

  function handlePrimaryModalClick() {
    if (!scheduleEditorOpen && !tagEditorOpen) {
      return;
    }

    setScheduleEditorOpen(false);
    setTimeMenuOpen(false);
    setRecurrenceUnitMenuOpen(false);
    setTagEditorOpen(false);
    handleSave({ closeAfterSave: false });
  }

  useEffect(() => {
    function handleDocumentPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element) || modalRef.current?.contains(target)) {
        return;
      }

      const opensAnotherTask = Boolean(target.closest("[data-task-open-target='true']"));
      handleSave({ closeAfterSave: !opensAnotherTask });
    }

    document.addEventListener("pointerdown", handleDocumentPointerDown, true);
    return () => document.removeEventListener("pointerdown", handleDocumentPointerDown, true);
  });

  function toggleRecurrenceWeekday(weekday: WeekdayToken): void {
    setRecurrenceWeekdays((current) =>
      current.includes(weekday) ? current.filter((value) => value !== weekday) : [...current, weekday]
    );
  }

  function moveScheduleMonth(offset: number): void {
    setScheduleViewDate((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }

  function cyclePriority(): void {
    const nextPriority = priority === "low" ? "medium" : priority === "medium" ? "high" : "low";
    setDepartingPriority(priority);
    setPriority(nextPriority);
    if (priorityAnimationTimerRef.current !== null) window.clearTimeout(priorityAnimationTimerRef.current);
    priorityAnimationTimerRef.current = window.setTimeout(() => setDepartingPriority(null), 300);
  }

  useEffect(() => () => {
    if (priorityAnimationTimerRef.current !== null) window.clearTimeout(priorityAnimationTimerRef.current);
  }, []);

  useEffect(() => {
    if (!titleRef.current) {
      return;
    }
    titleRef.current.style.height = "0px";
    titleRef.current.style.height = `${titleRef.current.scrollHeight}px`;
  }, [title]);

  useEffect(() => {
    if (!descriptionRef.current) {
      return;
    }
    descriptionRef.current.style.height = "0px";
    descriptionRef.current.style.height = `${descriptionRef.current.scrollHeight}px`;
  }, [description]);

  return (
    <div className="task-floating-layer">
      <section
        ref={modalRef}
        className="task-floating-modal"
        onClick={(event) => {
          event.stopPropagation();
          handlePrimaryModalClick();
        }}
        onKeyDown={handleKeyDown}
        style={{ left, top }}
      >
        <header className="task-floating-header">
          <div className="task-floating-topline">
            <StatusCheckbox
              status={status}
              onCycleStatus={() => setStatus((currentStatus) => getNextStatus(currentStatus))}
              label={`Change ${title} status to ${getNextStatus(status)}`}
            />
            <button
              className="task-floating-topline-button"
              aria-expanded={scheduleEditorOpen}
              onClick={(event) => {
                event.stopPropagation();
                setTagEditorOpen(false);
                setScheduleViewDate(parseDateString(date));
                setTimeMenuOpen(false);
                setRecurrenceUnitMenuOpen(false);
                setScheduleEditorOpen((current) => !current);
              }}
            >
              <span>{topSummary}</span>
            </button>
          </div>
          <div className="task-floating-header-actions">
            {task.status !== "completed" ? (
              <button className="task-icon-button" onClick={() => onDelete(task)} aria-label="Delete task">
                {"\u{1F5D1}"}
              </button>
            ) : null}
            <button className="task-icon-button" onClick={onCancel} aria-label="Close without saving">
              {"\u00D7"}
            </button>
          </div>
        </header>
        {schedulePresence.value ? (
          <div className="task-top-editor-popover task-schedule-editor" data-presence={schedulePresence.state} onClick={(event) => event.stopPropagation()}>
            <div className="task-schedule-calendar">
              <div className="task-date-nav">
                <button type="button" onClick={() => moveScheduleMonth(-1)} aria-label="Previous month">
                  {"\u2039"}
                </button>
                <span>{scheduleMonthLabel}</span>
                <button type="button" onClick={() => moveScheduleMonth(1)} aria-label="Next month">
                  {"\u203A"}
                </button>
              </div>
              <div className="task-date-weekdays">
                {weekdayLabels.map((weekday) => (
                  <span key={weekday}>{weekday}</span>
                ))}
              </div>
              <div className="task-date-grid">
                {scheduleCalendarDays.map((day, index) => {
                  if (!day) {
                    return <span key={`empty-${index}`} className="task-date-empty-cell" />;
                  }

                  const dayValue = formatDateString(day);
                  const isSelected = dayValue === date;

                  return (
                    <button
                      key={dayValue}
                      type="button"
                      className={`task-date-cell ${isSelected ? "is-selected" : ""}`}
                      onClick={() => setDate(dayValue)}
                    >
                      {day.getDate()}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="task-schedule-section task-time-dropdown">
              <span className="task-schedule-section-title">Time</span>
              <button type="button" className="task-time-dropdown-trigger" aria-expanded={timeMenuOpen} onClick={() => setTimeMenuOpen((current) => !current)}>
                <span>{time || "No time"}</span>
                <span className="task-time-dropdown-chevron" aria-hidden="true" />
              </button>
              {timeMenuPresence.value ? (
                <div className="task-time-dropdown-menu custom-scrollbar" data-presence={timeMenuPresence.state}>
                  <button
                    type="button"
                    className={`task-time-option ${time ? "" : "is-selected"}`}
                    onClick={() => {
                      setTime("");
                      setTimeMenuOpen(false);
                    }}
                  >
                    No time
                  </button>
                  {timeOptions.map((timeOption) => (
                    <button
                      key={timeOption}
                      type="button"
                      className={`task-time-option ${timeOption === time ? "is-selected" : ""}`}
                      onClick={() => {
                        setTime(timeOption);
                        setTimeMenuOpen(false);
                      }}
                    >
                      {timeOption}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="task-schedule-section">
              <label className="task-repeat-switch-row">
                <span>Repeat</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={repeatEnabled}
                  className={`task-repeat-switch ${repeatEnabled ? "is-on" : ""}`}
                  onClick={() => setRepeatEnabled((current) => !current)}
                >
                  <span className="task-repeat-switch-thumb" />
                </button>
              </label>
              {repeatPresence.value ? (
                <div className="task-recurrence-editor" data-presence={repeatPresence.state}>
                  <div className="task-recurrence-interval-row">
                    <span>Every</span>
                    <input
                      className="task-top-editor-input task-recurrence-interval-input"
                      type="number"
                      min={1}
                      step={1}
                      value={recurrenceInterval}
                      onChange={(event) => setRecurrenceInterval(normalizeInterval(event.target.value))}
                    />
                    <div className="task-unit-dropdown">
                      <button
                        type="button"
                        className="task-unit-dropdown-trigger"
                        aria-expanded={recurrenceUnitMenuOpen}
                        onClick={() => setRecurrenceUnitMenuOpen((current) => !current)}
                      >
                        <span>{recurrenceUnitLabel}</span>
                        <span className="task-time-dropdown-chevron" aria-hidden="true" />
                      </button>
                      {unitMenuPresence.value ? (
                        <div className="task-unit-dropdown-menu" data-presence={unitMenuPresence.state}>
                          {recurrenceUnitOptions.map((unitOption) => {
                            const unitLabel = unitOption === "custom" ? "custom" : recurrenceInterval > 1 ? `${unitOption}s` : unitOption;

                            return (
                              <button
                                key={unitOption}
                                type="button"
                                className={`task-time-option ${unitOption === repeatUnit ? "is-selected" : ""}`}
                                onClick={() => {
                                  setRepeatUnit(unitOption);
                                  setRecurrenceType(unitOption === "custom" ? "weekly" : recurrenceUnitToType(unitOption));
                                  if (unitOption !== "custom") {
                                    setRecurrenceWeekdays([]);
                                  }
                                  setRecurrenceUnitMenuOpen(false);
                                }}
                              >
                                {unitLabel}
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  {customWeekdaysPresence.value ? (
                    <div className="task-recurrence-weekdays" data-presence={customWeekdaysPresence.state}>
                      {weekdayOrder.map((weekday) => (
                        <button
                          key={weekday}
                          type="button"
                          className={`task-weekday-chip ${recurrenceWeekdays.includes(weekday) ? "is-selected" : ""}`}
                          onClick={() => toggleRecurrenceWeekday(weekday)}
                        >
                          {weekday}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
        <textarea
          ref={titleRef}
          className="task-edit-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Task title"
          rows={1}
        />
        <textarea
          ref={descriptionRef}
          className="task-edit-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Description"
          rows={1}
        />
        <footer className="task-bottom-meta" onClick={(event) => event.stopPropagation()}>
          <button type="button" className={`task-priority-cycle priority-${priority}`} onClick={cyclePriority} aria-label="Cycle priority">
            {departingPriority && departingPriorityLabel ? (
              <span key={`departing-${departingPriority}`} className="task-priority-cycle-option is-exiting" aria-hidden="true">
                <span className={`priority-icon priority-${departingPriority}`} />
                {departingPriorityLabel}
              </span>
            ) : null}
            <span key={priority} className="task-priority-cycle-option is-entering">
              <span className={`priority-icon priority-${priority}`} aria-hidden="true" />
              {priorityLabel}
            </span>
          </button>
          <button
            type="button"
            className={`task-tag-pill ${tag ? "has-value" : ""}`}
            style={{ "--tag-accent": selectedTagColor ?? "var(--input-border)" } as CSSProperties}
            onClick={() => {
              setScheduleEditorOpen(false);
              setTagEditorOpen((current) => !current);
            }}
          >
            {tag || "No tag"}
          </button>
          {tagMenuPresence.value ? (
            <div className="task-tag-dropdown-menu" data-presence={tagMenuPresence.state}>
              <button
                type="button"
                className={`task-tag-option ${tag ? "" : "is-selected"}`}
                onClick={() => {
                  setTag("");
                  setTagEditorOpen(false);
                }}
              >
                No tag
              </button>
              {tags.map((tagOption) => (
                <button
                  key={tagOption.title}
                  type="button"
                  className={`task-tag-option ${tagOption.title === tag ? "is-selected" : ""}`}
                  style={{ "--tag-accent": tagOption.hex } as CSSProperties}
                  onClick={() => {
                    setTag(tagOption.title);
                    setTagEditorOpen(false);
                  }}
                >
                  {tagOption.title}
                </button>
              ))}
            </div>
          ) : null}
        </footer>
      </section>
    </div>
  );
}
