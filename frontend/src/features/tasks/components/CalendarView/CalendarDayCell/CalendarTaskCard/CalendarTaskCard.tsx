import { useState, type CSSProperties, type DragEvent, type KeyboardEvent } from "react";
import type { Task } from "../../../../types/task.types";
import "./CalendarTaskCard.css";

type CalendarTaskCardProps = {
  task: Task;
  tagColor?: string;
  onClick: (task: Task, anchorRect: DOMRect) => void;
  onDragStart?: (task: Task) => void;
  onDragEnd?: () => void;
  onDropOnTask?: (task: Task, position: "before" | "after") => void;
};

export function CalendarTaskCard({
  task,
  tagColor,
  onClick,
  onDragStart,
  onDragEnd,
  onDropOnTask
}: CalendarTaskCardProps) {
  const isMovableTask = task.status !== "completed";
  const priorityAccent = task.priority === "high" ? "#ef665c" : task.priority === "low" ? "#58aaf5" : "#ffd45e";
  const [isDragOver, setIsDragOver] = useState(false);
  const [dropPosition, setDropPosition] = useState<"before" | "after" | null>(null);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onClick(task, event.currentTarget.getBoundingClientRect());
    }
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (!onDropOnTask || !isMovableTask) {
      return;
    }

    event.preventDefault();
    const bounds = event.currentTarget.getBoundingClientRect();
    const nextDropPosition = event.clientY <= bounds.top + bounds.height / 2 ? "before" : "after";
    setDropPosition(nextDropPosition);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    if (!onDropOnTask || !isMovableTask) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    const nextDropPosition = dropPosition ?? "before";
    setIsDragOver(false);
    setDropPosition(null);
    onDropOnTask(task, nextDropPosition);
  }

  return (
    <div
      className={`task-compact-item ${isDragOver ? "drop-target-active" : ""} ${dropPosition === "before" ? "drop-before" : ""} ${dropPosition === "after" ? "drop-after" : ""}`}
      data-task-open-target="true"
      style={{ "--task-accent": tagColor || priorityAccent } as CSSProperties}
      onClick={(event) => onClick(task, event.currentTarget.getBoundingClientRect())}
      onKeyDown={handleKeyDown}
      draggable={isMovableTask}
      onDragStart={() => onDragStart?.(task)}
      onDragEnd={onDragEnd}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onDragEnter={() => setIsDragOver(true)}
      onDragLeave={() => {
        setIsDragOver(false);
        setDropPosition(null);
      }}
      role="button"
      tabIndex={0}
    >
      <span className="task-compact-title">{task.title}</span>
      {task.priority && task.priority !== "medium" ? <span className={`task-compact-priority priority-${task.priority}`}>{task.priority}</span> : null}
      {task.time ? <span className="task-compact-time">| {task.time}</span> : null}
    </div>
  );
}
