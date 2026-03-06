import type { Task, WeekResponse } from "../types";
import { formatDateLabel } from "../utils";
import { TaskCard } from "./TaskCard";

type Next7DaysViewProps = {
  data: WeekResponse | null;
  onSelectTask: (task: Task) => void;
};

export function Next7DaysView({ data, onSelectTask }: Next7DaysViewProps) {
  if (!data) {
    return <div className="panel empty-state">Loading weekly tasks...</div>;
  }

  return (
    <section className="week-grid">
      <article className="panel day-column">
        <header>
          <h2>Overdue</h2>
        </header>
        <div className="task-list">
          {data.overdue.length ? data.overdue.map((task) => <TaskCard key={task.id} task={task} onClick={onSelectTask} />) : <p className="muted">No overdue tasks.</p>}
        </div>
      </article>
      {data.days.map((day, index) => (
        <article className="panel day-column" key={day.date}>
          <header>
            <h2>{index === 0 ? "Today" : formatDateLabel(day.date)}</h2>
            <span>{day.date}</span>
          </header>
          <div className="task-list">
            {day.tasks.length ? day.tasks.map((task) => <TaskCard key={task.id} task={task} onClick={onSelectTask} />) : <p className="muted">No tasks.</p>}
          </div>
        </article>
      ))}
    </section>
  );
}
