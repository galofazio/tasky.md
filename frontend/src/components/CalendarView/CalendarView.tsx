import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Task } from "../../types";
import { buildCalendarDays, groupTasksByDate } from "../../utils";
import { TaskCompactItem } from "../TaskCompactItem/TaskCompactItem";
import "./CalendarView.css";

type CalendarViewProps = {
  year: number;
  month: number;
  tasks: Task[];
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
  inlineCreateDate: string | null;
  onCreateForDate: (date: string) => void;
  onCancelInlineCreate: () => void;
  onSubmitInlineCreate: (date: string, title: string) => void;
};

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function CalendarView({
  year,
  month,
  tasks,
  getTagColor,
  onSelectTask,
  inlineCreateDate,
  onCreateForDate,
  onCancelInlineCreate,
  onSubmitInlineCreate
}: CalendarViewProps) {
  const [draftTitle, setDraftTitle] = useState("");
  const inlineCreateRef = useRef<HTMLFormElement | null>(null);
  const days = buildCalendarDays(year, month);
  const groupedTasks = groupTasksByDate(tasks);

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

  function handleDraftInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      onCancelInlineCreate();
    }
  }

  return (
    <section className="panel calendar-panel">
      <div className="calendar-weekdays">
        {weekdayLabels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className="calendar-grid">
        {days.map((day) => (
          <article key={day.key} className={`calendar-cell ${day.date ? "" : "empty"}`}>
            {day.date ? (
              <>
                <header className="calendar-cell-header">
                  <span>{Number(day.date.slice(-2))}</span>
                  <button className="calendar-add-button" onClick={() => onCreateForDate(day.date!)} aria-label={`Add task for ${day.date}`}>
                    +
                  </button>
                </header>
                <div className="calendar-task-list">
                  {inlineCreateDate === day.date ? (
                    <form
                      ref={inlineCreateRef}
                      className="task-compact-item calendar-inline-create-card"
                      onSubmit={(event) => {
                        event.preventDefault();
                        onSubmitInlineCreate(day.date, draftTitle);
                      }}
                    >
                      <input
                        className="calendar-inline-create-input"
                        value={draftTitle}
                        onChange={(event) => setDraftTitle(event.target.value)}
                        onKeyDown={handleDraftInputKeyDown}
                        placeholder="Task title..."
                        autoFocus
                      />
                    </form>
                  ) : null}
                  {(groupedTasks[day.date] ?? []).map((task) => (
                    <TaskCompactItem key={task.id} task={task} tagColor={getTagColor(task.tag)} onClick={onSelectTask} />
                  ))}
                </div>
              </>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}
