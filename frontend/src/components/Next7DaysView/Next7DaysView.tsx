import type { Task, WeekResponse } from "../../types";
import { formatDateLabel } from "../../utils";
import { TaskCard } from "../TaskCard/TaskCard";
import "./Next7DaysView.css";

type Next7DaysViewProps = {
  data: WeekResponse | null;
  completedTasks: Task[];
  getTagColor: (tag?: string) => string | undefined;
  onSelectTask: (task: Task) => void;
  onToggleTask: (task: Task) => void;
};

export function Next7DaysView({ data, completedTasks, getTagColor, onSelectTask, onToggleTask }: Next7DaysViewProps) {
  if (!data) {
    return <div className="panel empty-state">Loading weekly tasks...</div>;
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
          <header>
            <h2>{index === 0 ? `${formatDateLabel(day.date)} (Today)` : formatDateLabel(day.date)}</h2>
          </header>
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
