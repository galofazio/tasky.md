import { memo, useEffect, useRef, useState, type DragEvent, type RefObject } from "react";
import type { InlineTaskDraft, Task } from "../../../types/task.types";
import { InlineCreateForm } from "../../InlineCreateForm/InlineCreateForm";
import type { InlineCreateTag } from "../../InlineCreateForm/inlineCreate";
import { CalendarTaskCard } from "./CalendarTaskCard/CalendarTaskCard";
import { useResizeAnimation } from "../../../../../shared/hooks/useResizeAnimation";

type CalendarDayCellProps = {
  date: string;
  isOutsideMonth: boolean;
  isToday: boolean;
  tasks: Task[];
  selectedTaskId?: string;
  isInlineCreateOpen: boolean;
  inlineCreateRef: RefObject<HTMLFormElement | null>;
  draftTitle?: string;
  tags: InlineCreateTag[];
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
  onDragTaskStart: (task: Task) => void;
  onDragTaskEnd: () => void;
  onDropTaskForDate: (date: string, order?: number) => void;
  onCreateForDate: (date: string) => void;
  onCancelInlineCreate: () => void;
  onDraftTitleChange: (title: string) => void;
  onSubmitInlineCreate: (date: string, draft: InlineTaskDraft) => void;
};

function CalendarDayCellComponent({
  date,
  isOutsideMonth,
  isToday,
  tasks,
  selectedTaskId,
  isInlineCreateOpen,
  inlineCreateRef,
  draftTitle,
  tags,
  getTagColor,
  onSelectTask,
  onDragTaskStart,
  onDragTaskEnd,
  onDropTaskForDate,
  onCreateForDate,
  onCancelInlineCreate,
  onDraftTitleChange,
  onSubmitInlineCreate
}: CalendarDayCellProps) {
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
      className={`calendar-cell ${isOutsideMonth ? "outside-month" : ""} ${isToday ? "today" : ""} ${isDragOver ? "drop-target-active" : ""}`}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
    >
      <header className="calendar-cell-header">
        <span>{Number(date.slice(-2))}</span>
        <button className="calendar-add-button" onClick={() => onCreateForDate(date)} aria-label={`Add task for ${date}`}>
          +
        </button>
      </header>
      <div className="calendar-task-list">
        {isInlineCreateOpen ? (
          <InlineCreateForm
            date={date}
            title={draftTitle ?? ""}
            tags={tags}
            variant="calendar"
            formRef={inlineCreateRef}
            onTitleChange={onDraftTitleChange}
            onCancel={onCancelInlineCreate}
            onSubmit={onSubmitInlineCreate}
          />
        ) : null}
        {tasks.map((task) => (
          <CalendarTaskCard
            key={task.id}
            task={task}
            selected={task.id === selectedTaskId}
            tagColor={getTagColor(task.tag)}
            onClick={onSelectTask}
            onDragStart={onDragTaskStart}
            onDragEnd={onDragTaskEnd}
            onDropOnTask={(targetTask, position) =>
              onDropTaskForDate(targetTask.date, (targetTask.order ?? 1) + (position === "after" ? 1 : 0))
            }
          />
        ))}
      </div>
    </article>
  );
}

export const CalendarDayCell = memo(CalendarDayCellComponent, (previousProps, nextProps) => {
  return (
    previousProps.date === nextProps.date &&
    previousProps.isOutsideMonth === nextProps.isOutsideMonth &&
    previousProps.isToday === nextProps.isToday &&
    previousProps.tasks === nextProps.tasks &&
    previousProps.selectedTaskId === nextProps.selectedTaskId &&
    previousProps.isInlineCreateOpen === nextProps.isInlineCreateOpen &&
    previousProps.draftTitle === nextProps.draftTitle &&
    previousProps.tags === nextProps.tags
  );
});
