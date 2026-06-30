import { useEffect, useMemo, useRef, useState } from "react";
import type { InlineTaskDraft, Task, WeekResponse } from "../../types/task.types";
import type { InlineCreateTag } from "../InlineCreateForm/inlineCreate";
import { DayColumn } from "./DayColumn/DayColumn";
import { OverdueColumn } from "./OverdueColumn/OverdueColumn";
import { layoutDaysIntoColumns, type WeekLayoutMode } from "./weekLayout";
import "./Next7DaysView.css";

type Next7DaysViewProps = {
  data: WeekResponse | null;
  layout: WeekLayoutMode;
  completedTasksByDate: Record<string, Task[]>;
  tags: InlineCreateTag[];
  selectedTaskId?: string;
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
  onToggleTask: (task: Task) => void;
  onMoveTaskToDate: (task: Task, date: string, order?: number) => void;
  inlineCreateDate: string | null;
  onCreateForDate: (date: string) => void;
  onCancelInlineCreate: () => void;
  onSubmitInlineCreate: (date: string, draft: InlineTaskDraft) => void;
};

export function Next7DaysView({
  data,
  layout,
  completedTasksByDate,
  tags,
  selectedTaskId,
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
  const [flowHeight, setFlowHeight] = useState(760);
  const flowRef = useRef<HTMLDivElement | null>(null);
  const inlineCreateRef = useRef<HTMLFormElement | null>(null);
  const draggedTaskRef = useRef<Task | null>(null);

  useEffect(() => {
    setDraftTitle("");
  }, [inlineCreateDate]);

  useEffect(() => {
    if (!flowRef.current) {
      return;
    }

    const updateHeight = () => {
      if (flowRef.current) {
        setFlowHeight(flowRef.current.clientHeight || 760);
      }
    };
    updateHeight();

    const resizeObserver = new ResizeObserver(updateHeight);
    resizeObserver.observe(flowRef.current);
    return () => resizeObserver.disconnect();
  }, []);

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

  const today = data?.days[0];
  const upcomingDayColumns = useMemo(() => {
    const upcomingDays = data?.days.slice(1) ?? [];
    const estimateDayHeight = (day: WeekResponse["days"][number]) => {
      const pendingCount = day.tasks.length;
      const completedCount = completedTasksByDate[day.date]?.length ?? 0;
      const taskHeight = 78;
      const taskGap = 8;
      const shellHeight = 44;
      const taskListHeight = pendingCount
        ? pendingCount * taskHeight + Math.max(0, pendingCount - 1) * taskGap
        : 68;
      const completedHeight = completedCount
        ? 24 + completedCount * taskHeight + completedCount * taskGap
        : 0;
      return shellHeight + taskListHeight + completedHeight;
    };

    return layoutDaysIntoColumns(upcomingDays, layout, flowHeight, estimateDayHeight);
  }, [completedTasksByDate, data?.days, flowHeight, layout]);

  if (!data) {
    return <div className="panel empty-state">Loading weekly tasks...</div>;
  }

  const renderDay = (day: WeekResponse["days"][number], index: number) => (
    <DayColumn
      key={day.date}
      date={day.date}
      index={index}
      tasks={day.tasks}
      completedTasks={completedTasksByDate[day.date] ?? []}
      selectedTaskId={selectedTaskId}
      inlineCreateDate={inlineCreateDate}
      inlineCreateRef={inlineCreateRef}
      draftTitle={draftTitle}
      tags={tags}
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
  );

  return (
    <section className={`week-grid custom-scrollbar ${data.overdue.length ? "has-overdue" : ""}`}>
      {data.overdue.length ? (
        <div className="week-fixed-column">
          <OverdueColumn
            tasks={data.overdue}
            selectedTaskId={selectedTaskId}
            getTagColor={getTagColor}
            onSelectTask={onSelectTask}
            onToggleTask={onToggleTask}
            onDragTaskStart={handleDragTaskStart}
            onDragTaskEnd={handleDragTaskEnd}
            onDropTaskForDate={handleDropTask}
          />
        </div>
      ) : null}
      {today ? <div className="week-fixed-column">{renderDay(today, 0)}</div> : null}
      <div className="week-flowing-days" ref={flowRef}>
        {upcomingDayColumns.map((days, columnIndex) => (
          <div className="week-flow-column" key={days.map((day) => day.date).join("|")}>
            {days.map((day, dayIndex) => renderDay(day, columnIndex * 3 + dayIndex + 1))}
          </div>
        ))}
      </div>
    </section>
  );
}
