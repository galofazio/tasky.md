import { useEffect, useRef, useState } from "react";
import type { Task, WeekResponse } from "../../types";
import { DayColumn } from "./DayColumn/DayColumn";
import { OverdueColumn } from "./OverdueColumn/OverdueColumn";
import "./Next7DaysView.css";

type Next7DaysViewProps = {
  data: WeekResponse | null;
  completedTasksByDate: Record<string, Task[]>;
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
  onToggleTask: (task: Task) => void;
  onMoveTaskToDate: (task: Task, date: string) => void;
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
  const [draggedTask, setDraggedTask] = useState<Task | null>(null);
  const inlineCreateRef = useRef<HTMLFormElement | null>(null);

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

  if (!data) {
    return <div className="panel empty-state">Loading weekly tasks...</div>;
  }

  return (
    <section className="week-grid">
      <OverdueColumn
        tasks={data.overdue}
        getTagColor={getTagColor}
        onSelectTask={onSelectTask}
        onToggleTask={onToggleTask}
        onDragTaskStart={setDraggedTask}
        onDragTaskEnd={() => setDraggedTask(null)}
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
          onDragTaskStart={setDraggedTask}
          onDragTaskEnd={() => setDraggedTask(null)}
          onDropTaskForDate={(date) => {
            if (!draggedTask) {
              return;
            }
            onMoveTaskToDate(draggedTask, date);
            setDraggedTask(null);
          }}
          onCreateForDate={onCreateForDate}
          onCancelInlineCreate={onCancelInlineCreate}
          onSetDraftTitle={setDraftTitle}
          onSubmitInlineCreate={onSubmitInlineCreate}
        />
      ))}
    </section>
  );
}
