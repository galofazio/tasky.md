import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Task, WeekResponse } from "../../types";
import { formatDateLabel } from "../../utils";
import { TaskCard } from "../TaskCard/TaskCard";
import "./Next7DaysView.css";

type Next7DaysViewProps = {
  data: WeekResponse | null;
  completedTasks: Task[];
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
  onToggleTask: (task: Task) => void;
  inlineCreateDate: string | null;
  onCreateForDate: (date: string) => void;
  onCancelInlineCreate: () => void;
  onSubmitInlineCreate: (date: string, title: string) => void;
};

export function Next7DaysView({
  data,
  completedTasks,
  getTagColor,
  onSelectTask,
  onToggleTask,
  inlineCreateDate,
  onCreateForDate,
  onCancelInlineCreate,
  onSubmitInlineCreate
}: Next7DaysViewProps) {
  const [draftTitle, setDraftTitle] = useState("");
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

  function handleDraftInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      onCancelInlineCreate();
    }
  }

  return (
    <section className="week-grid">
      <article className="day-column">
        <header>
          <h2>Overdue</h2>
        </header>
        <div className="task-list">
          {data.overdue.length ? data.overdue.map((task) => <TaskCard key={task.id} task={task} tagColor={getTagColor(task.tag)} onClick={onSelectTask} onToggle={onToggleTask} />) : <p className="muted">No overdue tasks.</p>}
        </div>
      </article>
      {data.days.map((day, index) => (
        <article className="day-column" key={day.date}>
          <header className="day-column-header">
            <h2>{index === 0 ? `${formatDateLabel(day.date)} (Today)` : formatDateLabel(day.date)}</h2>
            <button className="day-add-button" onClick={() => onCreateForDate(day.date)} aria-label={`Add task for ${day.date}`}>
              +
            </button>
          </header>
          {inlineCreateDate === day.date ? (
            <form
              ref={inlineCreateRef}
              className="task-card inline-create-card"
              onSubmit={(event) => {
                event.preventDefault();
                onSubmitInlineCreate(day.date, draftTitle);
              }}
            >
              <input
                className="inline-create-input"
                value={draftTitle}
                onChange={(event) => setDraftTitle(event.target.value)}
                onKeyDown={handleDraftInputKeyDown}
                placeholder="New task title..."
                autoFocus
              />
            </form>
          ) : null}
          <div className="task-list">
            {day.tasks.length ? day.tasks.map((task) => <TaskCard key={task.id} task={task} tagColor={getTagColor(task.tag)} onClick={onSelectTask} onToggle={onToggleTask} />) : <p className="muted">No tasks.</p>}
            {completedTasks.filter((task) => task.date === day.date).length ? (
              <div className="completed-inline-group">
                <p className="muted completed-inline-label">Completed</p>
                {completedTasks
                  .filter((task) => task.date === day.date)
                  .map((task) => <TaskCard key={task.id} task={task} tagColor={getTagColor(task.tag)} disabled onClick={onSelectTask} onToggle={onToggleTask} />)}
              </div>
            ) : null}
          </div>
        </article>
      ))}
    </section>
  );
}
