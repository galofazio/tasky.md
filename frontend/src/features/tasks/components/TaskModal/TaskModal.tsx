import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { TagSetting } from "../../../settings";
import type { Task, TaskPriority, TaskStatus } from "../../types/task.types";
import {
  buildRecurrenceString,
  formatRecurrenceLabel,
  parseRecurrenceString,
  type RecurrenceType,
  type WeekdayToken
} from "../../utils/recurrence";
import { DateSelector } from "./DateSelector/DateSelector";
import { StatusCheckbox } from "../StatusCheckbox/StatusCheckbox";
import { TimeSelector } from "./TimeSelector/TimeSelector";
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

function recurrenceUnitToType(unit: "day" | "week" | "month" | "year"): Exclude<RecurrenceType, "none"> {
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

export function TaskModal({ task, tags, anchorRect, onCancel, onSave, onDelete, onValidationError }: TaskModalProps) {
  const parsedRecurrence = useMemo(() => parseRecurrenceString(task.recurrence), [task.recurrence]);

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [date, setDate] = useState(task.date);
  const [time, setTime] = useState(task.time ?? "");
  const [tag, setTag] = useState(task.tag ?? "");
  const [priority, setPriority] = useState<TaskPriority>(task.priority ?? "medium");
  const [scheduleEditorOpen, setScheduleEditorOpen] = useState(false);
  const [tagEditorOpen, setTagEditorOpen] = useState(false);
  const [repeatEnabled, setRepeatEnabled] = useState(parsedRecurrence.type !== "none");
  const [recurrenceType, setRecurrenceType] = useState<Exclude<RecurrenceType, "none">>(
    parsedRecurrence.type === "none" ? "daily" : parsedRecurrence.type
  );
  const [recurrenceInterval, setRecurrenceInterval] = useState<number>(parsedRecurrence.interval);
  const [recurrenceWeekdays, setRecurrenceWeekdays] = useState<WeekdayToken[]>(parsedRecurrence.weekdays);
  const titleRef = useRef<HTMLTextAreaElement | null>(null);
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);
  const modalRef = useRef<HTMLElement | null>(null);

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
  const recurrenceUnit = useMemo(() => getRecurrenceUnit(recurrenceType), [recurrenceType]);
  const isPluralRecurrenceUnit = recurrenceInterval > 1;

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

  const modalWidth = 350;
  const gap = 10;
  const viewportPadding = 8;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;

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
              onClick={(event) => {
                event.stopPropagation();
                setTagEditorOpen(false);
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
        {scheduleEditorOpen ? (
          <div className="task-top-editor-popover task-schedule-editor" onClick={(event) => event.stopPropagation()}>
            <div className="task-schedule-row">
              <DateSelector value={date} onChange={setDate} />
              <TimeSelector value={time} onChange={setTime} />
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
            </div>
            {repeatEnabled ? (
              <div className="task-recurrence-editor">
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
                  <select
                    className="task-top-editor-input task-recurrence-unit-select"
                    value={recurrenceUnit}
                    onChange={(event) =>
                      setRecurrenceType(recurrenceUnitToType(event.target.value as "day" | "week" | "month" | "year"))
                    }
                  >
                    <option value="day">{isPluralRecurrenceUnit ? "days" : "day"}</option>
                    <option value="week">{isPluralRecurrenceUnit ? "weeks" : "week"}</option>
                    <option value="month">{isPluralRecurrenceUnit ? "months" : "month"}</option>
                    <option value="year">{isPluralRecurrenceUnit ? "years" : "year"}</option>
                  </select>
                </div>
                {recurrenceType === "weekly" ? (
                  <div className="task-recurrence-weekdays">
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
          <select
            className={`task-priority-select priority-${priority}`}
            value={priority}
            onChange={(event) => setPriority(event.target.value as TaskPriority)}
            aria-label="Task priority"
          >
            <option value="low">Low priority</option>
            <option value="medium">Medium priority</option>
            <option value="high">High priority</option>
          </select>
          <button
            type="button"
            className={`task-tag-pill ${tag ? "has-value" : ""}`}
            onClick={() => {
              setScheduleEditorOpen(false);
              setTagEditorOpen((current) => !current);
            }}
          >
            {tag || "No tag"}
          </button>
          {tagEditorOpen ? (
            <select className="task-bottom-tag-select" value={tag} onChange={(event) => setTag(event.target.value)}>
              <option value="">No tag</option>
              {tags.map((tagOption) => (
                <option key={tagOption.title} value={tagOption.title}>
                  {tagOption.title}
                </option>
              ))}
            </select>
          ) : null}
        </footer>
      </section>
    </div>
  );
}
