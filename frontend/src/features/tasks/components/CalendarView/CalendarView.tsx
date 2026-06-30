import { useCallback, useEffect, useRef, useState } from "react";
import type { InlineTaskDraft, Task } from "../../types/task.types";
import type { InlineCreateTag } from "../InlineCreateForm/inlineCreate";
import { buildCalendarDays } from "../../utils/taskDates";
import { CalendarDayCell } from "./CalendarDayCell/CalendarDayCell";
import "./CalendarView.css";

type CalendarViewProps = {
  year: number;
  month: number;
  tasksByDate: Record<string, Task[]>;
  tags: InlineCreateTag[];
  selectedTaskId?: string;
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
  onMoveTaskToDate: (task: Task, date: string, order?: number) => void;
  inlineCreateDate: string | null;
  onCreateForDate: (date: string) => void;
  onCancelInlineCreate: () => void;
  onSubmitInlineCreate: (date: string, draft: InlineTaskDraft) => void;
};

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const emptyTasks: Task[] = [];

export function CalendarView({
  year,
  month,
  tasksByDate,
  tags,
  selectedTaskId,
  getTagColor,
  onSelectTask,
  onMoveTaskToDate,
  inlineCreateDate,
  onCreateForDate,
  onCancelInlineCreate,
  onSubmitInlineCreate
}: CalendarViewProps) {
  const [draftTitle, setDraftTitle] = useState("");
  const inlineCreateRef = useRef<HTMLFormElement | null>(null);
  const draggedTaskRef = useRef<Task | null>(null);
  const days = buildCalendarDays(year, month);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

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

  const handleDragTaskStart = useCallback((task: Task) => {
    draggedTaskRef.current = task;
  }, []);

  const handleDragTaskEnd = useCallback(() => {
    draggedTaskRef.current = null;
  }, []);

  const handleDropTaskForDate = useCallback((date: string, order?: number) => {
    const draggedTask = draggedTaskRef.current;
    if (!draggedTask) {
      return;
    }

    onMoveTaskToDate(draggedTask, date, order);
    draggedTaskRef.current = null;
  }, [onMoveTaskToDate]);

  return (
    <section className="panel calendar-panel">
      <div className="calendar-weekdays">
        {weekdayLabels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className="calendar-grid">
        {days.map((day) => (
          <CalendarDayCell
            key={day.key}
            date={day.date}
            isOutsideMonth={!day.isCurrentMonth}
            isToday={day.date === today}
            tasks={tasksByDate[day.date] ?? emptyTasks}
            selectedTaskId={selectedTaskId}
            isInlineCreateOpen={inlineCreateDate === day.date}
            inlineCreateRef={inlineCreateRef}
            draftTitle={inlineCreateDate === day.date ? draftTitle : undefined}
            tags={tags}
            getTagColor={getTagColor}
            onSelectTask={onSelectTask}
            onDragTaskStart={handleDragTaskStart}
            onDragTaskEnd={handleDragTaskEnd}
            onDropTaskForDate={handleDropTaskForDate}
            onCreateForDate={onCreateForDate}
            onCancelInlineCreate={onCancelInlineCreate}
            onDraftTitleChange={setDraftTitle}
            onSubmitInlineCreate={onSubmitInlineCreate}
          />
        ))}
      </div>
    </section>
  );
}
