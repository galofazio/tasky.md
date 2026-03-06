import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { TagSetting, Task } from "../../types";
import "./TaskModal.css";

type TaskModalProps = {
  task: Task;
  tags: TagSetting[];
  anchorRect: DOMRect | null;
  onCancel: () => void;
  onSave: (
    task: Task,
    updates: { title: string; description: string; completed: boolean; date: string; time?: string; tag?: string },
    options?: { closeAfterSave?: boolean }
  ) => void;
  onDelete: (task: Task) => void;
};

function formatTaskDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
}

type TopField = "time" | "date" | "tag" | null;

export function TaskModal({ task, tags, anchorRect, onCancel, onSave, onDelete }: TaskModalProps) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [completed, setCompleted] = useState(task.status === "completed");
  const [date, setDate] = useState(task.date);
  const [time, setTime] = useState(task.time ?? "");
  const [tag, setTag] = useState(task.tag ?? "");
  const [editingTopField, setEditingTopField] = useState<TopField>(null);
  const titleRef = useRef<HTMLTextAreaElement | null>(null);
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);

  const metaText = useMemo(() => {
    return {
      time: time || "--:--",
      date: formatTaskDate(date),
      tag: tag || "No tag"
    };
  }, [date, tag, time]);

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
    onSave(task, {
      title: title.trim() || task.title,
      description: description.trim(),
      completed,
      date,
      time: time.trim() || undefined,
      tag: tag.trim() || undefined
    }, options);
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
            <input
              className="task-checkbox"
              type="checkbox"
              checked={completed}
              onChange={(event) => setCompleted(event.target.checked)}
              aria-label={`Mark ${title} as ${completed ? "pending" : "completed"}`}
            />
            <button className="task-top-param" onClick={() => setEditingTopField("time")}>
              {metaText.time}
            </button>
            <span>|</span>
            <button className="task-top-param" onClick={() => setEditingTopField("date")}>
              {metaText.date}
            </button>
            <span>|</span>
            <button className="task-top-param" onClick={() => setEditingTopField("tag")}>
              {metaText.tag}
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
        {editingTopField ? (
          <div className="task-top-editor-popover" onClick={(event) => event.stopPropagation()}>
            {editingTopField === "time" ? (
              <input className="task-top-editor-input" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
            ) : null}
            {editingTopField === "date" ? (
              <input className="task-top-editor-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            ) : null}
            {editingTopField === "tag" ? (
              <select className="task-top-editor-input" value={tag} onChange={(event) => setTag(event.target.value)}>
                <option value="">No tag</option>
                {tags.map((tagOption) => (
                  <option key={tagOption.title} value={tagOption.title}>
                    {tagOption.title}
                  </option>
                ))}
              </select>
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
      </section>
    </div>
  );
}
