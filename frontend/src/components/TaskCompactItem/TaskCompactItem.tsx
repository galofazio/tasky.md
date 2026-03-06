import type { KeyboardEvent } from "react";
import type { Task } from "../../types";
import "./TaskCompactItem.css";

type TaskCompactItemProps = {
  task: Task;
  tagColor?: string;
  onClick: (task: Task, anchorRect: DOMRect) => void;
};

export function TaskCompactItem({ task, tagColor, onClick }: TaskCompactItemProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onClick(task, event.currentTarget.getBoundingClientRect());
    }
  }

  return (
    <div
      className="task-compact-item"
      style={tagColor ? { backgroundColor: tagColor } : undefined}
      onClick={(event) => onClick(task, event.currentTarget.getBoundingClientRect())}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
    >
      <span className="task-compact-title">{task.title}</span>
      {task.time ? <span className="task-compact-time">| {task.time}</span> : null}
    </div>
  );
}
