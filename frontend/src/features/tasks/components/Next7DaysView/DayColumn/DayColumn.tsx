import { memo, useEffect, useRef, useState, type DragEvent, type RefObject } from "react";
import { formatDateLabel } from "../../../../../shared/utils/dateLabels";
import type { InlineTaskDraft, Task } from "../../../types/task.types";
import { TaskCard } from "../TaskCard/TaskCard";
import { CompletedGroup } from "../CompletedGroup/CompletedGroup";
import { InlineCreateForm } from "../../InlineCreateForm/InlineCreateForm";
import type { InlineCreateTag } from "../../InlineCreateForm/inlineCreate";
import { useResizeAnimation } from "../../../../../shared/hooks/useResizeAnimation";

type DayColumnProps = {
  date: string;
  index: number;
  tasks: Task[];
  completedTasks: Task[];
  selectedTaskId?: string;
  inlineCreateDate: string | null;
  inlineCreateRef: RefObject<HTMLFormElement | null>;
  draftTitle: string;
  tags: InlineCreateTag[];
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
  onToggleTask: (task: Task) => void;
  onDragTaskStart: (task: Task) => void;
  onDragTaskEnd: () => void;
  onDropTaskForDate: (date: string, order?: number) => void;
  onCreateForDate: (date: string) => void;
  onCancelInlineCreate: () => void;
  onSetDraftTitle: (title: string) => void;
  onSubmitInlineCreate: (date: string, draft: InlineTaskDraft) => void;
};

function DayColumnComponent({
  date,
  index,
  tasks,
  completedTasks,
  selectedTaskId,
  inlineCreateDate,
  inlineCreateRef,
  draftTitle,
  tags,
  getTagColor,
  onSelectTask,
  onToggleTask,
  onDragTaskStart,
  onDragTaskEnd,
  onDropTaskForDate,
  onCreateForDate,
  onCancelInlineCreate,
  onSetDraftTitle,
  onSubmitInlineCreate
}: DayColumnProps) {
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
    event.preventDefault();
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    dragDepthRef.current = 0;
    setIsDragOver(false);
    onDropTaskForDate(date, tasks.length + 1);
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    const nextTarget = event.relatedTarget;
    if (dragDepthRef.current > 0 || (nextTarget instanceof Node && event.currentTarget.contains(nextTarget))) {
      return;
    }
    setIsDragOver(false);
  }

  function handleDragEnter() {
    dragDepthRef.current += 1;
    setIsDragOver(true);
  }

  return (
    <article
      ref={resizeRef}
      className={`day-column ${isDragOver ? "drop-target-active" : ""}`}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
    >
      <header className="day-column-header">
        <h2>{index === 0 ? `${formatDateLabel(date)} (Today)` : formatDateLabel(date)}</h2>
        <button className="day-add-button" onClick={() => onCreateForDate(date)} aria-label={`Add task for ${date}`}>
          +
        </button>
      </header>
      {inlineCreateDate === date ? (
        <InlineCreateForm
          date={date}
          title={draftTitle}
          tags={tags}
          variant="week"
          formRef={inlineCreateRef}
          onTitleChange={onSetDraftTitle}
          onCancel={onCancelInlineCreate}
          onSubmit={onSubmitInlineCreate}
        />
      ) : null}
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
          <p className="muted">No tasks.</p>
        )}
        <CompletedGroup tasks={completedTasks} selectedTaskId={selectedTaskId} getTagColor={getTagColor} onSelectTask={onSelectTask} onToggleTask={onToggleTask} />
      </div>
    </article>
  );
}

export const DayColumn = memo(DayColumnComponent);
