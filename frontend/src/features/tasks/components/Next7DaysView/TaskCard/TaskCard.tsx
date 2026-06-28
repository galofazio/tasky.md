import { useState, type CSSProperties, type DragEvent, type KeyboardEvent } from "react";
import type { Task } from "../../../types/task.types";
import { StatusCheckbox } from "../../StatusCheckbox/StatusCheckbox";
import "./TaskCard.css";

type TaskCardProps = {
  task: Task;
  compact?: boolean;
  disabled?: boolean;
  tagColor?: string;
  onClick: (task: Task, anchorRect: DOMRect) => void;
  onToggle: (task: Task) => void;
  onDragStart?: (task: Task) => void;
  onDragEnd?: () => void;
  onDropOnTask?: (task: Task, position: "before" | "after") => void;
};

export function TaskCard({
  task,
  compact = false,
  disabled = false,
  tagColor,
  onClick,
  onToggle,
  onDragStart,
  onDragEnd,
  onDropOnTask
}: TaskCardProps) {
  const metaParts = [task.priority ? `${task.priority} priority` : null, task.tag, task.time, task.location].filter(Boolean);
  const priorityAccent = task.priority === "high" ? "#ef665c" : task.priority === "low" ? "#58aaf5" : "#ffd45e";
  const isMovableTask = !disabled && task.status !== "completed";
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

  function getNextStatusLabel(): string {
    if (task.status === "pending") {
      return "in progress";
    }

    if (task.status === "inprogress") {
      return "completed";
    }

    return "pending";
  }

  return (
    <div
      className={`task-card ${compact ? "compact" : ""} ${disabled ? "disabled-task" : ""} ${isDragOver ? "drop-target-active" : ""} ${dropPosition === "before" ? "drop-before" : ""} ${dropPosition === "after" ? "drop-after" : ""}`}
      style={{ "--task-accent": tagColor || priorityAccent } as CSSProperties}
      data-task-open-target="true"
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
      <div className="task-card-layout">
        <StatusCheckbox
          status={task.status}
          onCycleStatus={() => onToggle(task)}
          label={`Change ${task.title} status to ${getNextStatusLabel()}`}
        />
        <div className="task-card-right">
          <strong className="task-card-title">{task.title}</strong>
          <div className="task-card-meta-text">{metaParts.join(" | ")}</div>
        </div>
      </div>
    </div>
  );
}
