import type { KeyboardEvent } from "react";
import type { Task } from "../../../types";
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
};

export function TaskCard({
  task,
  compact = false,
  disabled = false,
  tagColor,
  onClick,
  onToggle,
  onDragStart,
  onDragEnd
}: TaskCardProps) {
  const metaParts = [task.tag, task.time, task.location].filter(Boolean);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onClick(task, event.currentTarget.getBoundingClientRect());
    }
  }

  return (
    <div
      className={`task-card ${compact ? "compact" : ""} ${disabled ? "disabled-task" : ""}`}
      onClick={(event) => onClick(task, event.currentTarget.getBoundingClientRect())}
      onKeyDown={handleKeyDown}
      draggable={!disabled && task.status === "pending"}
      onDragStart={() => onDragStart?.(task)}
      onDragEnd={onDragEnd}
      role="button"
      tabIndex={0}
    >
      <div className="task-card-layout">
        <div className="task-card-left">
          <input
            className="task-checkbox"
            type="checkbox"
            checked={task.status === "completed"}
            onChange={() => onToggle(task)}
            onClick={(event) => event.stopPropagation()}
            aria-label={`Mark ${task.title} as ${task.status === "completed" ? "pending" : "completed"}`}
          />
          <div className="task-tag-marker" style={tagColor ? { backgroundColor: tagColor } : undefined} />
        </div>
        <div className="task-card-right">
          <strong className="task-card-title">{task.title}</strong>
          <div className="task-card-meta-text">{metaParts.join(" | ")}</div>
        </div>
      </div>
    </div>
  );
}
