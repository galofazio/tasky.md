import { useEffect, useRef, useState } from "react";
import type { Task, WeekResponse } from "../../types/task.types";
import { DayColumn } from "./DayColumn/DayColumn";
import { OverdueColumn } from "./OverdueColumn/OverdueColumn";
import "./Next7DaysView.css";

type Next7DaysViewProps = {
  data: WeekResponse | null;
  completedTasksByDate: Record<string, Task[]>;
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
  onToggleTask: (task: Task) => void;
  onMoveTaskToDate: (task: Task, date: string, order?: number) => void;
  inlineCreateDate: string | null;
  onCreateForDate: (date: string) => void;
  onCancelInlineCreate: () => void;
  onSubmitInlineCreate: (date: string, title: string) => void;
};

export function Next7DaysView({
  data,
  completedTasksByDate,
  getTagColor,
  onSelectTask,
  onToggleTask,
  onMoveTaskToDate,
  inlineCreateDate,
  onCreateForDate,
  onCancelInlineCreate,
  onSubmitInlineCreate
}: Next7DaysViewProps) {
  const [draftTitle, setDraftTitle] = useState("");
  const inlineCreateRef = useRef<HTMLFormElement | null>(null);
  const draggedTaskRef = useRef<Task | null>(null);

  useEffect(() => {
    setDraftTitle("");
  }, [inlineCreateDate]);

  useEffect(() => {
    if (!inlineCreateDate) {
      return;
    }

    function handleClickOutside(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      if (inlineCreateRef.current?.contains(target)) {
        return;
      }
      onCancelInlineCreate();
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [inlineCreateDate, onCancelInlineCreate]);

  function handleDragTaskStart(task: Task) {
    draggedTaskRef.current = task;
  }

  function handleDragTaskEnd() {
    draggedTaskRef.current = null;
  }

  function handleDropTask(date: string, order?: number) {
    const draggedTask = draggedTaskRef.current;
    if (!draggedTask) {
      return;
    }

    onMoveTaskToDate(draggedTask, date, order);
    draggedTaskRef.current = null;
  }

  if (!data) {
    return <div className="panel empty-state">Loading weekly tasks...</div>;
  }

  return (
    <section className="week-grid custom-scrollbar">
      <OverdueColumn
        tasks={data.overdue}
        getTagColor={getTagColor}
        onSelectTask={onSelectTask}
        onToggleTask={onToggleTask}
        onDragTaskStart={handleDragTaskStart}
        onDragTaskEnd={handleDragTaskEnd}
      />
      {data.days.map((day, index) => (
        <DayColumn
          key={day.date}
          date={day.date}
          index={index}
          tasks={day.tasks}
          completedTasks={completedTasksByDate[day.date] ?? []}
          inlineCreateDate={inlineCreateDate}
          inlineCreateRef={inlineCreateRef}
          draftTitle={draftTitle}
          getTagColor={getTagColor}
          onSelectTask={onSelectTask}
          onToggleTask={onToggleTask}
          onDragTaskStart={handleDragTaskStart}
          onDragTaskEnd={handleDragTaskEnd}
          onDropTaskForDate={handleDropTask}
          onCreateForDate={onCreateForDate}
          onCancelInlineCreate={onCancelInlineCreate}
          onSetDraftTitle={setDraftTitle}
          onSubmitInlineCreate={onSubmitInlineCreate}
        />
      ))}
    </section>
  );
}
