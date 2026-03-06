import type { KeyboardEvent } from "react";
import type { Task } from "../../types";
import "./TaskCompactItem.css";

type TaskCompactItemProps = {
  task: Task;
  tagColor?: string;
  onClick: (task: Task) => void;
  onToggle: (task: Task) => void;
};

export function TaskCompactItem({ task, onClick, onToggle }: TaskCompactItemProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onClick(task);
    }
  }

  return (
    <div className="task-compact-item" onClick={() => onClick(task)} onKeyDown={handleKeyDown} role="button" tabIndex={0}>
      <input
        className="task-checkbox compact-checkbox"
        type="checkbox"
        checked={task.status === "completed"}
        onChange={() => onToggle(task)}
        onClick={(event) => event.stopPropagation()}
        aria-label={`Mark ${task.title} as completed`}
      />
      <span>{task.time ? `${task.time} ` : ""}{task.title}</span>
    </div>
  );
}
