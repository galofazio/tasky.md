import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { buildRecurrenceString, formatRecurrenceLabel, parseRecurrenceString, type RecurrenceType, type WeekdayToken } from "../../recurrence";
import type { TagSetting, Task, TaskStatus } from "../../types";
import { StatusCheckbox } from "../StatusCheckbox/StatusCheckbox";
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
    },
    options?: { closeAfterSave?: boolean }
  ) => void;
  onDelete: (task: Task) => void;
};

type TopField = "time" | "date" | "tag" | "recurrence" | null;

const weekdayOrder: WeekdayToken[] = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

function formatTaskDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
}

function normalizeInterval(value: string): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function getRecurrenceUnit(type: RecurrenceType): "day" | "week" | "month" | "year" {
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

function recurrenceUnitToType(unit: "day" | "week" | "month" | "year"): RecurrenceType {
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

export function TaskModal({ task, tags, anchorRect, onCancel, onSave, onDelete }: TaskModalProps) {
  const parsedRecurrence = useMemo(() => parseRecurrenceString(task.recurrence), [task.recurrence]);

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [date, setDate] = useState(task.date);
  const [time, setTime] = useState(task.time ?? "");
  const [tag, setTag] = useState(task.tag ?? "");
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>(parsedRecurrence.type);
  const [recurrenceInterval, setRecurrenceInterval] = useState<number>(parsedRecurrence.interval);
  const [recurrenceWeekdays, setRecurrenceWeekdays] = useState<WeekdayToken[]>(parsedRecurrence.weekdays);
  const [editingTopField, setEditingTopField] = useState<TopField>(null);
  const titleRef = useRef<HTMLTextAreaElement | null>(null);
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);

  const recurrenceValue = useMemo(
    () =>
      buildRecurrenceString({
        type: recurrenceType,
        interval: recurrenceInterval,
        weekdays: recurrenceWeekdays
      }),
    [recurrenceInterval, recurrenceType, recurrenceWeekdays]
  );

  const recurrenceLabel = useMemo(() => formatRecurrenceLabel(recurrenceValue), [recurrenceValue]);
  const showTopEditor = editingTopField === "time" || editingTopField === "date" || editingTopField === "recurrence";
  const recurrenceUnit = useMemo(
    () => (recurrenceType === "none" ? "day" : getRecurrenceUnit(recurrenceType)),
    [recurrenceType]
  );
  const isPluralRecurrenceUnit = recurrenceInterval > 1;

  const metaText = useMemo(
    () => ({
      time: time || "--:--",
      date: formatTaskDate(date),
      recurrence: recurrenceLabel
    }),
    [date, recurrenceLabel, time]
  );

  const modalWidth = 320;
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
    onSave(
      task,
      {
        title: title.trim() || task.title,
        description: description.trim(),
        status,
        date,
        time: time.trim() || undefined,
        tag: tag.trim() || undefined,
        recurrence: recurrenceValue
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
    if (!editingTopField) {
      return;
    }
    setEditingTopField(null);
    handleSave({ closeAfterSave: false });
  }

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
    <div className="task-floating-layer" onClick={handleSave}>
      <section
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
            <button className="task-top-param" onClick={() => setEditingTopField("time")}>
              {metaText.time}
            </button>
            <span>|</span>
            <button className="task-top-param" onClick={() => setEditingTopField("date")}>
              {metaText.date}
            </button>
            <span>|</span>
            <button className="task-top-param" onClick={() => setEditingTopField("recurrence")}>
              {metaText.recurrence}
            </button>
          </div>
          <div className="task-floating-header-actions">
            <button className="task-icon-button" onClick={() => onDelete(task)} aria-label="Delete task">
              🗑
            </button>
            <button className="task-icon-button" onClick={onCancel} aria-label="Close without saving">
              ×
            </button>
          </div>
        </header>
        {showTopEditor ? (
          <div className="task-top-editor-popover" onClick={(event) => event.stopPropagation()}>
            {editingTopField === "time" ? (
              <input className="task-top-editor-input" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
            ) : null}
            {editingTopField === "date" ? (
              <input className="task-top-editor-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            ) : null}
            {editingTopField === "recurrence" ? (
              <div className="task-recurrence-editor">
                <select
                  className="task-top-editor-input"
                  value={recurrenceType === "none" ? "none" : "custom"}
                  onChange={(event) => {
                    if (event.target.value === "none") {
                      setRecurrenceType("none");
                      return;
                    }
                    if (recurrenceType === "none") {
                      setRecurrenceType("daily");
                    }
                  }}
                >
                  <option value="none">No recurrence</option>
                  <option value="custom">Recurring</option>
                </select>
                {recurrenceType !== "none" ? (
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
                ) : null}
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
          <button type="button" className={`task-tag-pill ${tag ? "has-value" : ""}`} onClick={() => setEditingTopField("tag")}>
            {tag || "No tag"}
          </button>
          {editingTopField === "tag" ? (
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
