import type { Task } from "../../types";
import { buildCalendarDays, groupTasksByDate } from "../../utils";
import { TaskCompactItem } from "../TaskCompactItem/TaskCompactItem";
import "./CalendarView.css";

type CalendarViewProps = {
  year: number;
  month: number;
  tasks: Task[];
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task) => void;
  onToggleTask: (task: Task) => void;
};

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function CalendarView({ year, month, tasks, getTagColor, onSelectTask, onToggleTask }: CalendarViewProps) {
  const days = buildCalendarDays(year, month);
  const groupedTasks = groupTasksByDate(tasks);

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
                <header>{Number(day.date.slice(-2))}</header>
                <div className="calendar-task-list">
                  {(groupedTasks[day.date] ?? []).map((task) => (
                    <TaskCompactItem key={task.id} task={task} tagColor={getTagColor(task.tag)} onClick={onSelectTask} onToggle={onToggleTask} />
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
