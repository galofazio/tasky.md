import type { KeyboardEvent } from "react";
import type { Task } from "../../types";
import "./TaskCompactItem.css";

type TaskCompactItemProps = {
  task: Task;
  tagColor?: string;
  onClick: (task: Task) => void;
};

export function TaskCompactItem({ task, tagColor, onClick }: TaskCompactItemProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onClick(task);
    }
  }

  return (
    <div
      className="task-compact-item"
      style={tagColor ? { backgroundColor: tagColor } : undefined}
      onClick={() => onClick(task)}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
    >
      <span className="task-compact-title">{task.title}</span>
      {task.time ? <span className="task-compact-time">| {task.time}</span> : null}
    </div>
  );
}
