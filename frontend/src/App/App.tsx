import { useEffect, useState } from "react";
import { api } from "../api";
import { CalendarView } from "../components/CalendarView/CalendarView";
import { Header } from "../components/Header/Header";
import { MonthNavigator } from "../components/MonthNavigator/MonthNavigator";
import { Next7DaysView } from "../components/Next7DaysView/Next7DaysView";
import { SettingsModal } from "../components/SettingsModal/SettingsModal";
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
  const [selectedTaskAnchorRect, setSelectedTaskAnchorRect] = useState<DOMRect | null>(null);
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

  async function handleDeleteTask(task: Task) {
    await api.deleteTask(task.id);
    setSelectedTask(null);
    setSelectedTaskAnchorRect(null);
    await refreshAll();
  }

  async function handleCompleteTask(task: Task) {
    await api.completeTask(task.id);
    setSelectedTask(null);
    setSelectedTaskAnchorRect(null);
    await refreshAll();
  }

  async function handleReopenTask(task: Task) {
    await api.reopenTask(task.id);
    setSelectedTask(null);
    setSelectedTaskAnchorRect(null);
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

  function openTaskModal(task: Task, anchorRect: DOMRect) {
    setSelectedTask(task);
    setSelectedTaskAnchorRect(anchorRect);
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

  async function handleSaveFromTaskModal(
    task: Task,
    updates: { title: string; description: string; completed: boolean; date: string; time?: string; tag?: string },
    options?: { closeAfterSave?: boolean }
  ) {
    const closeAfterSave = options?.closeAfterSave ?? true;
    const nextTitle = updates.title.trim() || task.title;
    const nextDescription = updates.description.trim();
    const nextDate = updates.date;
    const nextTime = updates.time;
    const nextTag = updates.tag;
    const descriptionValue = nextDescription || undefined;
    const fieldsChanged =
      task.title !== nextTitle ||
      (task.description ?? "") !== nextDescription ||
      task.date !== nextDate ||
      (task.time ?? "") !== (nextTime ?? "") ||
      (task.tag ?? "") !== (nextTag ?? "");

    if (task.status === "completed" && fieldsChanged) {
      await api.reopenTask(task.id);
      await api.updateTask(task.id, {
        date: nextDate,
        title: nextTitle,
        time: nextTime,
        description: descriptionValue,
        recurrence: task.recurrence,
        location: task.location,
        tag: nextTag,
        notePath: task.notePath
      });
      await api.completeTask(task.id);
      if (closeAfterSave) {
        setSelectedTask(null);
        setSelectedTaskAnchorRect(null);
        await refreshAll();
      } else {
        setSelectedTask((current) =>
          current
            ? {
                ...current,
                title: nextTitle,
                description: descriptionValue,
                date: nextDate,
                time: nextTime,
                tag: nextTag,
                status: "completed"
              }
            : current
        );
      }
      return;
    }

    if (task.status === "pending" && fieldsChanged) {
      await api.updateTask(task.id, {
        date: nextDate,
        title: nextTitle,
        time: nextTime,
        description: descriptionValue,
        recurrence: task.recurrence,
        location: task.location,
        tag: nextTag,
        notePath: task.notePath
      });
    }

    if (updates.completed && task.status === "pending") {
      await api.completeTask(task.id);
    }
    if (!updates.completed && task.status === "completed") {
      await api.reopenTask(task.id);
    }

    if (closeAfterSave) {
      setSelectedTask(null);
      setSelectedTaskAnchorRect(null);
      await refreshAll();
      return;
    }

    setSelectedTask((current) =>
      current
        ? {
            ...current,
            title: nextTitle,
            description: descriptionValue,
            date: nextDate,
            time: nextTime,
            tag: nextTag,
            status: updates.completed ? "completed" : "pending"
          }
        : current
    );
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
              onSelectTask={openTaskModal}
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
                onSelectTask={openTaskModal}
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
          tags={settings.tags}
          anchorRect={selectedTaskAnchorRect}
          onCancel={() => {
            setSelectedTask(null);
            setSelectedTaskAnchorRect(null);
          }}
          onSave={(task, updates, options) => void handleSaveFromTaskModal(task, updates, options)}
          onDelete={(task) => void handleDeleteTask(task)}
        />
      ) : null}

      {showSettings ? (
        <SettingsModal settings={settings} onClose={() => setShowSettings(false)} onSubmit={handleSaveSettings} />
      ) : null}
    </div>
  );
}
