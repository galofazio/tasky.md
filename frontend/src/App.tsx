import { useEffect, useState } from "react";
import { api } from "./api";
import { CalendarView } from "./components/CalendarView";
import { Header } from "./components/Header";
import { MonthNavigator } from "./components/MonthNavigator";
import { Next7DaysView } from "./components/Next7DaysView";
import { SettingsModal } from "./components/SettingsModal";
import { TaskFormModal } from "./components/TaskFormModal";
import { TaskModal } from "./components/TaskModal";
import type { AllTasksResponse, Settings, Task, TaskInput, WeekResponse } from "./types";

const initialMonthDate = new Date();

export default function App() {
  const [activeView, setActiveView] = useState<"week" | "calendar">("week");
  const [weekData, setWeekData] = useState<WeekResponse | null>(null);
  const [monthTasks, setMonthTasks] = useState<Task[]>([]);
  const [allTasks, setAllTasks] = useState<AllTasksResponse>({ pending: [], completed: [] });
  const [settings, setSettings] = useState<Settings>({ vaultPath: "", tags: [] });
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [currentYear, setCurrentYear] = useState(initialMonthDate.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(initialMonthDate.getMonth() + 1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function refreshAll(year = currentYear, month = currentMonth) {
    setLoading(true);
    setError("");
    try {
      const [week, monthResponse, tasks, nextSettings] = await Promise.all([
        api.getWeekTasks(),
        api.getMonthTasks(year, month),
        api.getAllTasks(),
        api.getSettings()
      ]);
      setWeekData(week);
      setMonthTasks(monthResponse.tasks);
      setAllTasks(tasks);
      setSettings(nextSettings);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshAll();
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const monthResponse = await api.getMonthTasks(currentYear, currentMonth);
        setMonthTasks(monthResponse.tasks);
      } catch (caughtError) {
        setError(caughtError instanceof Error ? caughtError.message : "Request failed");
      }
    })();
  }, [currentYear, currentMonth]);

  async function handleCreateTask(payload: TaskInput) {
    await api.createTask(payload);
    setIsCreating(false);
    await refreshAll();
  }

  async function handleUpdateTask(payload: TaskInput) {
    if (!editingTask) {
      return;
    }
    await api.updateTask(editingTask.id, payload);
    setEditingTask(null);
    setSelectedTask(null);
    await refreshAll();
  }

  async function handleDeleteTask(task: Task) {
    await api.deleteTask(task.id);
    setSelectedTask(null);
    await refreshAll();
  }

  async function handleCompleteTask(task: Task) {
    await api.completeTask(task.id);
    setSelectedTask(null);
    await refreshAll();
  }

  async function handleReopenTask(task: Task) {
    await api.reopenTask(task.id);
    setSelectedTask(null);
    await refreshAll();
  }

  async function handleSaveSettings(nextSettings: Settings) {
    await api.updateSettings(nextSettings);
    setShowSettings(false);
    await refreshAll();
  }

  function openEditModal(task: Task) {
    setSelectedTask(null);
    setEditingTask(task);
  }

  function moveMonth(offset: number) {
    const nextDate = new Date(currentYear, currentMonth - 1 + offset, 1);
    setCurrentYear(nextDate.getFullYear());
    setCurrentMonth(nextDate.getMonth() + 1);
  }

  return (
    <div className="app-shell">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        onNewTask={() => setIsCreating(true)}
        onOpenSettings={() => setShowSettings(true)}
      />

      {error ? <div className="panel error-banner">{error}</div> : null}

      <main className="main-layout">
        <section className="content-column">
          {loading ? <div className="panel empty-state">Loading...</div> : null}
          {!loading && activeView === "week" ? <Next7DaysView data={weekData} onSelectTask={setSelectedTask} /> : null}
          {!loading && activeView === "calendar" ? (
            <>
              <MonthNavigator
                year={currentYear}
                month={currentMonth}
                onPrevious={() => moveMonth(-1)}
                onNext={() => moveMonth(1)}
              />
              <CalendarView year={currentYear} month={currentMonth} tasks={monthTasks} onSelectTask={setSelectedTask} />
            </>
          ) : null}
        </section>

        <aside className="panel sidebar">
          <h2>Recently Completed</h2>
          <div className="completed-list">
            {allTasks.completed.slice(0, 10).map((task) => (
              <button key={task.id} className="completed-item" onClick={() => setSelectedTask(task)}>
                <strong>{task.title}</strong>
                <span>{task.completedAt?.slice(0, 16).replace("T", " ")}</span>
              </button>
            ))}
            {!allTasks.completed.length ? <p className="muted">No completed tasks yet.</p> : null}
          </div>
        </aside>
      </main>

      {selectedTask ? (
        <TaskModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onEdit={openEditModal}
          onDelete={(task) => void handleDeleteTask(task)}
          onComplete={(task) => void handleCompleteTask(task)}
          onReopen={(task) => void handleReopenTask(task)}
        />
      ) : null}

      {isCreating ? (
        <TaskFormModal
          tags={settings.tags}
          onClose={() => setIsCreating(false)}
          onSubmit={handleCreateTask}
        />
      ) : null}

      {editingTask ? (
        <TaskFormModal
          task={editingTask}
          tags={settings.tags}
          onClose={() => setEditingTask(null)}
          onSubmit={handleUpdateTask}
        />
      ) : null}

      {showSettings ? (
        <SettingsModal settings={settings} onClose={() => setShowSettings(false)} onSubmit={handleSaveSettings} />
      ) : null}
    </div>
  );
}
