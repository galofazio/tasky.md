import { useState, type DragEvent, type KeyboardEvent } from "react";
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
      style={tagColor ? { backgroundColor: tagColor } : undefined}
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
      {task.time ? <span className="task-compact-time">| {task.time}</span> : null}
    </div>
  );
}
