import { memo, useState, type DragEvent, type RefObject } from "react";
import { formatDateLabel } from "../../../../../shared/utils/dateLabels";
import type { Task } from "../../../types/task.types";
import { TaskCard } from "../TaskCard/TaskCard";
import { CompletedGroup } from "../CompletedGroup/CompletedGroup";
import { InlineCreateForm } from "../InlineCreateForm/InlineCreateForm";

type DayColumnProps = {
  date: string;
  index: number;
  tasks: Task[];
  completedTasks: Task[];
  inlineCreateDate: string | null;
  inlineCreateRef: RefObject<HTMLFormElement | null>;
  draftTitle: string;
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
  onToggleTask: (task: Task) => void;
  onDragTaskStart: (task: Task) => void;
  onDragTaskEnd: () => void;
  onDropTaskForDate: (date: string, order?: number) => void;
  onCreateForDate: (date: string) => void;
  onCancelInlineCreate: () => void;
  onSetDraftTitle: (title: string) => void;
  onSubmitInlineCreate: (date: string, title: string) => void;
};

function DayColumnComponent({
  date,
  index,
  tasks,
  completedTasks,
  inlineCreateDate,
  inlineCreateRef,
  draftTitle,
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

  function handleDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault();
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setIsDragOver(false);
    onDropTaskForDate(date, tasks.length + 1);
  }

  return (
    <article
      className={`day-column ${isDragOver ? "drop-target-active" : ""}`}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onDragEnter={() => setIsDragOver(true)}
      onDragLeave={() => setIsDragOver(false)}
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
        <CompletedGroup tasks={completedTasks} getTagColor={getTagColor} onSelectTask={onSelectTask} onToggleTask={onToggleTask} />
      </div>
    </article>
  );
}

export const DayColumn = memo(DayColumnComponent);
