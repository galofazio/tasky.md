import { useEffect, useState } from "react";
import { api } from "../api";
import { CalendarView } from "../components/CalendarView/CalendarView";
import { Header } from "../components/Header/Header";
import { MonthNavigator } from "../components/MonthNavigator/MonthNavigator";
import { Next7DaysView } from "../components/Next7DaysView/Next7DaysView";
import { SettingsModal } from "../components/SettingsModal/SettingsModal";
import { TaskFormModal } from "../components/TaskFormModal/TaskFormModal";
import { TaskModal } from "../components/TaskModal/TaskModal";
import type { AllTasksResponse, Settings, Task, TaskInput, WeekResponse } from "../types";
import "./App.css";

const initialMonthDate = new Date();
function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function App() {
  const [activeView, setActiveView] = useState<"week" | "calendar">("week");
  const [weekData, setWeekData] = useState<WeekResponse | null>(null);
  const [monthTasks, setMonthTasks] = useState<Task[]>([]);
  const [allTasks, setAllTasks] = useState<AllTasksResponse>({ pending: [], completed: [] });
  const [settings, setSettings] = useState<Settings>({ vaultPath: "", colorMode: "light", tags: [] });
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [inlineCreateDate, setInlineCreateDate] = useState<string | null>(null);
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
    document.documentElement.dataset.theme = settings.colorMode;
  }, [settings.colorMode]);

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
    setInlineCreateDate(null);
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

  async function handleToggleTask(task: Task) {
    if (task.status === "completed") {
      await handleReopenTask(task);
      return;
    }

    await handleCompleteTask(task);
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

  function openInlineCreateForDate(date: string) {
    setInlineCreateDate(date);
  }

  function openInlineCreateForToday() {
    const today = weekData?.days[0]?.date ?? toLocalDateString(new Date());
    setInlineCreateDate(today);
  }

  async function handleCreateInlineTask(date: string, title: string) {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      return;
    }
    await handleCreateTask({ date, title: trimmedTitle });
  }

  function getTagColor(tagTitle?: string): string | undefined {
    const normalizedTagTitle = tagTitle?.trim().toLowerCase();
    if (!normalizedTagTitle) {
      return undefined;
    }

    return settings.tags.find((tag) => tag.title.trim().toLowerCase() === normalizedTagTitle)?.hex;
  }

  return (
    <div className="app-shell">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        onNewTask={openInlineCreateForToday}
        onOpenSettings={() => setShowSettings(true)}
      />

      {error ? <div className="panel error-banner">{error}</div> : null}

      <main className="main-layout">
        <section className="content-column">
          {loading ? <div className="panel empty-state">Loading...</div> : null}
          {!loading && activeView === "week" ? (
            <Next7DaysView
              data={weekData}
              completedTasks={allTasks.completed}
              getTagColor={getTagColor}
              onSelectTask={setSelectedTask}
              onToggleTask={(task) => void handleToggleTask(task)}
              inlineCreateDate={inlineCreateDate}
              onCreateForDate={openInlineCreateForDate}
              onCancelInlineCreate={() => setInlineCreateDate(null)}
              onSubmitInlineCreate={(date, title) => void handleCreateInlineTask(date, title)}
            />
          ) : null}
          {!loading && activeView === "calendar" ? (
            <>
              <MonthNavigator
                year={currentYear}
                month={currentMonth}
                onPrevious={() => moveMonth(-1)}
                onNext={() => moveMonth(1)}
              />
              <CalendarView
                year={currentYear}
                month={currentMonth}
                tasks={monthTasks}
                getTagColor={getTagColor}
                onSelectTask={setSelectedTask}
                inlineCreateDate={inlineCreateDate}
                onCreateForDate={openInlineCreateForDate}
                onCancelInlineCreate={() => setInlineCreateDate(null)}
                onSubmitInlineCreate={(date, title) => void handleCreateInlineTask(date, title)}
              />
            </>
          ) : null}
        </section>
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
