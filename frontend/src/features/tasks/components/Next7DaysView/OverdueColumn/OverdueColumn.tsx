import { memo } from "react";
import type { Task } from "../../../types/task.types";
import { TaskCard } from "../TaskCard/TaskCard";

type OverdueColumnProps = {
  tasks: Task[];
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
  onToggleTask: (task: Task) => void;
  onDragTaskStart: (task: Task) => void;
  onDragTaskEnd: () => void;
};

function OverdueColumnComponent({
  tasks,
  getTagColor,
  onSelectTask,
  onToggleTask,
  onDragTaskStart,
  onDragTaskEnd
}: OverdueColumnProps) {
  return (
    <article className="day-column">
      <header>
        <h2>Overdue</h2>
      </header>
      <div className="task-list">
        {tasks.length ? (
          tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              tagColor={getTagColor(task.tag)}
              onClick={onSelectTask}
              onToggle={onToggleTask}
              onDragStart={onDragTaskStart}
              onDragEnd={onDragTaskEnd}
            />
          ))
        ) : (
          <p className="muted">No overdue tasks.</p>
        )}
      </div>
    </article>
  );
}

export const OverdueColumn = memo(OverdueColumnComponent);
