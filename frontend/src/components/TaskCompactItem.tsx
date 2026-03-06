import type { Task } from "../types";

type TaskCompactItemProps = {
  task: Task;
  onClick: (task: Task) => void;
};

export function TaskCompactItem({ task, onClick }: TaskCompactItemProps) {
  return (
    <button className="task-compact-item" onClick={() => onClick(task)}>
      <span>{task.time ? `${task.time} ` : ""}{task.title}</span>
    </button>
  );
}
