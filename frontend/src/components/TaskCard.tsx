import type { Task } from "../types";

type TaskCardProps = {
  task: Task;
  compact?: boolean;
  disabled?: boolean;
  onClick: (task: Task) => void;
};

export function TaskCard({ task, compact = false, disabled = false, onClick }: TaskCardProps) {
  return (
    <button className={`task-card ${compact ? "compact" : ""} ${disabled ? "disabled-task" : ""}`} onClick={() => onClick(task)}>
      <strong>{task.title}</strong>
      <div className="task-card-meta">
        {task.time ? <span>{task.time}</span> : null}
        {task.tag ? <span className="tag-pill">{task.tag}</span> : null}
      </div>
    </button>
  );
}
