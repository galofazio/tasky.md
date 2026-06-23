import { memo } from "react";
import type { Task } from "../../../types/task.types";
import { TaskCard } from "../TaskCard/TaskCard";

type CompletedGroupProps = {
  tasks: Task[];
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
  onToggleTask: (task: Task) => void;
};

function CompletedGroupComponent({ tasks, getTagColor, onSelectTask, onToggleTask }: CompletedGroupProps) {
  if (!tasks.length) {
    return null;
  }

  return (
    <div className="completed-inline-group">
      <p className="muted completed-inline-label">Completed</p>
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          tagColor={getTagColor(task.tag)}
          disabled
          onClick={onSelectTask}
          onToggle={onToggleTask}
        />
      ))}
    </div>
  );
}

export const CompletedGroup = memo(CompletedGroupComponent);
