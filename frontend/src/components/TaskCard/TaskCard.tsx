import type { KeyboardEvent } from "react";
import type { Task } from "../../types";
import "./TaskCard.css";

type TaskCardProps = {
  task: Task;
  compact?: boolean;
  disabled?: boolean;
  tagColor?: string;
  onClick: (task: Task) => void;
  onToggle: (task: Task) => void;
};

export function TaskCard({ task, compact = false, disabled = false, tagColor, onClick, onToggle }: TaskCardProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onClick(task);
    }
  }

  return (
    <div
      className={`task-card ${compact ? "compact" : ""} ${disabled ? "disabled-task" : ""}`}
      onClick={() => onClick(task)}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
    >
      <div className="task-card-main">
        <input
          className="task-checkbox"
          type="checkbox"
          checked={task.status === "completed"}
          onChange={() => onToggle(task)}
          onClick={(event) => event.stopPropagation()}
          aria-label={`Mark ${task.title} as ${task.status === "completed" ? "pending" : "completed"}`}
        />
        <div className="task-card-content">
          <strong>{task.title}</strong>
          <div className="task-card-meta">
            {task.time ? <span>{task.time}</span> : null}
            {task.tag ? <span className="tag-pill" style={tagColor ? { backgroundColor: tagColor } : undefined}>{task.tag}</span> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
