import { memo, useEffect, useRef, useState, type DragEvent } from "react";
import type { Task } from "../../../types/task.types";
import { TaskCard } from "../TaskCard/TaskCard";
import { useResizeAnimation } from "../../../../../shared/hooks/useResizeAnimation";

type OverdueColumnProps = {
  tasks: Task[];
  selectedTaskId?: string;
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
  onToggleTask: (task: Task) => void;
  onDragTaskStart: (task: Task) => void;
  onDragTaskEnd: () => void;
  onDropTaskForDate: (date: string, order?: number) => void;
};

function OverdueColumnComponent({
  tasks,
  selectedTaskId,
  getTagColor,
  onSelectTask,
  onToggleTask,
  onDragTaskStart,
  onDragTaskEnd,
  onDropTaskForDate
}: OverdueColumnProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const dragDepthRef = useRef(0);
  const resizeRef = useResizeAnimation<HTMLElement>(300);

  useEffect(() => {
    const resetDragState = () => {
      dragDepthRef.current = 0;
      setIsDragOver(false);
    };
    document.addEventListener("dragend", resetDragState, true);
    document.addEventListener("drop", resetDragState, true);
    return () => {
      document.removeEventListener("dragend", resetDragState, true);
      document.removeEventListener("drop", resetDragState, true);
    };
  }, []);

  function handleDragOver(event: DragEvent<HTMLElement>) {
    if (tasks.length) event.preventDefault();
  }

  function handleDragEnter() {
    if (!tasks.length) return;
    dragDepthRef.current += 1;
    setIsDragOver(true);
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    const nextTarget = event.relatedTarget;
    if (dragDepthRef.current > 0 || (nextTarget instanceof Node && event.currentTarget.contains(nextTarget))) return;
    setIsDragOver(false);
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    const lastTask = tasks[tasks.length - 1];
    if (!lastTask) return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setIsDragOver(false);
    onDropTaskForDate(lastTask.date, (lastTask.order ?? 1) + 1);
  }

  return (
    <article
      ref={resizeRef}
      className={`day-column ${isDragOver ? "drop-target-active" : ""}`}
      onDragOver={handleDragOver}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <header>
        <h2>Overdue</h2>
      </header>
      <div className="task-list">
        {tasks.length ? (
          tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              selected={task.id === selectedTaskId}
              tagColor={getTagColor(task.tag)}
              onClick={onSelectTask}
              onToggle={onToggleTask}
              onDragStart={onDragTaskStart}
              onDragEnd={onDragTaskEnd}
              onDropOnTask={(targetTask, position) =>
                onDropTaskForDate(targetTask.date, (targetTask.order ?? 1) + (position === "after" ? 1 : 0))
              }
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
