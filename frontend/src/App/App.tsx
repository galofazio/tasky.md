import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import { AssistantPanel } from "../components/AssistantPanel/AssistantPanel";
import { CalendarView } from "../components/CalendarView/CalendarView";
import { Header } from "../components/Header/Header";
import { Next7DaysView } from "../components/Next7DaysView/Next7DaysView";
import { SettingsModal } from "../components/SettingsModal/SettingsModal";
import { TaskModal } from "../components/TaskModal/TaskModal";
import { calculateNextOccurrenceDate } from "../recurrence";
import type { Settings, Task, TaskInput, TaskStatus, WeekResponse } from "../types";
import "./App.css";

const initialMonthDate = new Date();

function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildNext7Dates(today = new Date()): string[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index);
    return toLocalDateString(date);
  });
}

function buildMonthDates(year: number, month: number): string[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, index) => {
    const day = String(index + 1).padStart(2, "0");
    return `${year}-${String(month).padStart(2, "0")}-${day}`;
  });
}

export default function App() {
  const [activeView, setActiveView] = useState<"week" | "calendar" | "assistant">("week");
  const [weekPendingByDate, setWeekPendingByDate] = useState<Record<string, Task[]>>({});
  const [weekCompletedByDate, setWeekCompletedByDate] = useState<Record<string, Task[]>>({});
  const [overdueTasks, setOverdueTasks] = useState<Task[]>([]);
  const [monthPendingByDate, setMonthPendingByDate] = useState<Record<string, Task[]>>({});
  const [settings, setSettings] = useState<Settings>({ vaultPath: "", colorMode: "light", tags: [] });
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [selectedTaskAnchorRect, setSelectedTaskAnchorRect] = useState<DOMRect | null>(null);
  const [inlineCreateDate, setInlineCreateDate] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [currentYear, setCurrentYear] = useState(initialMonthDate.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(initialMonthDate.getMonth() + 1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const didLoadInitialData = useRef(false);

  const weekDates = useMemo(() => buildNext7Dates(), []);
  const monthDates = useMemo(() => buildMonthDates(currentYear, currentMonth), [currentMonth, currentYear]);

  const weekData: WeekResponse = useMemo(
    () => ({
      overdue: overdueTasks,
      days: weekDates.map((date) => ({
        date,
        tasks: weekPendingByDate[date] ?? []
      }))
    }),
    [overdueTasks, weekDates, weekPendingByDate]
  );

  const refreshOverdue = useCallback(async () => {
    const response = await api.getOverdueTasks();
    setOverdueTasks(response.tasks);
  }, []);

  const refreshWeekDates = useCallback(async (dates: string[]) => {
    if (!dates.length) {
      return;
    }

    const uniqueDates = Array.from(new Set(dates));
    const responses = await Promise.all(uniqueDates.map((date) => api.getTasksForDate(date)));

    setWeekPendingByDate((current) => {
      const next = { ...current };
      for (const response of responses) {
        next[response.date] = response.pending;
      }
      return next;
    });

    setWeekCompletedByDate((current) => {
      const next = { ...current };
      for (const response of responses) {
        next[response.date] = response.completed;
      }
      return next;
    });
  }, []);

  const refreshVisibleWeek = useCallback(async () => {
    await Promise.all([refreshOverdue(), refreshWeekDates(weekDates)]);
  }, [refreshOverdue, refreshWeekDates, weekDates]);

  const refreshMonthDates = useCallback(async (dates: string[]) => {
    if (!dates.length) {
      return;
    }

    const uniqueDates = Array.from(new Set(dates));
    const responses = await Promise.all(uniqueDates.map((date) => api.getTasksForDate(date)));

    setMonthPendingByDate((current) => {
      const next = { ...current };
      for (const response of responses) {
        next[response.date] = response.pending;
      }
      return next;
    });
  }, []);

  const refreshMonth = useCallback(async () => {
    await refreshMonthDates(monthDates);
  }, [monthDates, refreshMonthDates]);

  const refreshAfterAssistantTaskMutation = useCallback(async () => {
    try {
      await Promise.all([refreshVisibleWeek(), refreshMonth()]);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Request failed");
    }
  }, [refreshMonth, refreshVisibleWeek]);

  const refreshSettings = useCallback(async () => {
    const nextSettings = await api.getSettings();
    setSettings(nextSettings);
  }, []);

  function isDateInVisibleWeek(date: string): boolean {
    return weekDates.includes(date);
  }

  function isDateInCurrentMonth(date: string): boolean {
    const monthPrefix = `${currentYear}-${String(currentMonth).padStart(2, "0")}`;
    return date.startsWith(monthPrefix);
  }

  async function refreshAfterTaskMutation(previousDate: string, nextDate?: string) {
    const affectedDates = Array.from(new Set([previousDate, nextDate].filter((date): date is string => Boolean(date))));
    const visibleWeekDates = affectedDates.filter(isDateInVisibleWeek);
    const touchesCurrentMonth = affectedDates.some(isDateInCurrentMonth);

    if (visibleWeekDates.length) {
      await refreshWeekDates(visibleWeekDates);
    }

    await refreshOverdue();

    if (touchesCurrentMonth) {
      const visibleMonthDates = affectedDates.filter(isDateInCurrentMonth);
      await refreshMonthDates(visibleMonthDates);
    }
  }

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError("");
      try {
        await Promise.all([refreshVisibleWeek(), refreshMonth(), refreshSettings()]);
        didLoadInitialData.current = true;
      } catch (caughtError) {
        setError(caughtError instanceof Error ? caughtError.message : "Request failed");
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshMonth, refreshSettings, refreshVisibleWeek]);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.colorMode;
  }, [settings.colorMode]);

  useEffect(() => {
    if (!didLoadInitialData.current) {
      return;
    }

    void (async () => {
      try {
        await refreshMonth();
      } catch (caughtError) {
        setError(caughtError instanceof Error ? caughtError.message : "Request failed");
      }
    })();
  }, [refreshMonth]);

  async function handleCreateTask(payload: TaskInput) {
    await api.createTask(payload);
    setInlineCreateDate(null);
    await refreshAfterTaskMutation(payload.date);
  }

  async function handleDeleteTask(task: Task) {
    await api.deleteTask(task.id);
    setSelectedTask(null);
    setSelectedTaskAnchorRect(null);
    await refreshAfterTaskMutation(task.date);
  }

  async function handleCompleteTask(task: Task) {
    const nextRecurringDate = calculateNextOccurrenceDate(task.date, task.recurrence);
    await api.completeTask(task.id);
    setSelectedTask(null);
    setSelectedTaskAnchorRect(null);
    await refreshAfterTaskMutation(task.date, nextRecurringDate);
  }

  async function handleReopenTask(task: Task) {
    await api.reopenTask(task.id);
    setSelectedTask(null);
    setSelectedTaskAnchorRect(null);
    await refreshAfterTaskMutation(task.date);
  }

  async function handleToggleTask(task: Task) {
    if (task.status === "pending") {
      await api.updateTask(task.id, {
        date: task.date,
        title: task.title,
        status: "inprogress",
        order: task.order,
        time: task.time,
        description: task.description,
        recurrence: task.recurrence,
        location: task.location,
        tag: task.tag,
        notePath: task.notePath
      });
      await refreshAfterTaskMutation(task.date, task.date);
      return;
    }

    if (task.status === "inprogress") {
      await handleCompleteTask(task);
      return;
    }

    await handleReopenTask(task);
  }

  async function handleMoveTaskToDate(task: Task, targetDate: string, targetOrder?: number) {
    if (task.status !== "pending") {
      return;
    }

    const taskOrder = task.order ?? 1;
    const desiredOrder = targetOrder ?? taskOrder;

    if (task.date === targetDate && taskOrder === desiredOrder) {
      return;
    }

    await api.updateTask(task.id, {
      date: targetDate,
      title: task.title,
      order: desiredOrder,
      time: task.time,
      description: task.description,
      recurrence: task.recurrence,
      location: task.location,
      tag: task.tag,
      notePath: task.notePath
    });

    if (selectedTask?.id === task.id) {
      setSelectedTask((current) => (current ? { ...current, date: targetDate, order: desiredOrder } : current));
    }

    await refreshAfterTaskMutation(task.date, targetDate);
  }

  async function handleSaveSettings(nextSettings: Settings) {
    await api.updateSettings(nextSettings);
    setShowSettings(false);
    await refreshSettings();
  }

  function openTaskModal(task: Task, anchorRect: DOMRect) {
    setSelectedTask(task);
    setSelectedTaskAnchorRect(anchorRect);
  }

  const moveMonth = useCallback((offset: number) => {
    const nextDate = new Date(currentYear, currentMonth - 1 + offset, 1);
    setCurrentYear(nextDate.getFullYear());
    setCurrentMonth(nextDate.getMonth() + 1);
  }, [currentMonth, currentYear]);

  const handlePreviousMonth = useCallback(() => moveMonth(-1), [moveMonth]);
  const handleNextMonth = useCallback(() => moveMonth(1), [moveMonth]);

  function openInlineCreateForDate(date: string) {
    setInlineCreateDate(date);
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
    updates: {
      title: string;
      description: string;
      status: TaskStatus;
      date: string;
      time?: string;
      tag?: string;
      recurrence?: string;
    },
    options?: { closeAfterSave?: boolean }
  ) {
    const closeAfterSave = options?.closeAfterSave ?? true;
    const nextTitle = updates.title.trim() || task.title;
    const nextDescription = updates.description.trim();
    const nextDate = updates.date;
    const nextTime = updates.time;
    const nextTag = updates.tag;
    const nextRecurrence = updates.recurrence?.trim() || undefined;
    let nextRecurringDateAfterCompletion: string | undefined;
    const descriptionValue = nextDescription || undefined;
    const fieldsChanged =
      task.title !== nextTitle ||
      (task.description ?? "") !== nextDescription ||
      task.date !== nextDate ||
      (task.time ?? "") !== (nextTime ?? "") ||
      (task.tag ?? "") !== (nextTag ?? "") ||
      (task.recurrence ?? "") !== (nextRecurrence ?? "");
    const statusChanged = task.status !== updates.status;
    const desiredPendingStatus: TaskStatus = updates.status === "inprogress" ? "inprogress" : "pending";

    if (task.status === "completed") {
      if (updates.status === "completed" && !fieldsChanged) {
        if (closeAfterSave) {
          setSelectedTask(null);
          setSelectedTaskAnchorRect(null);
        }
        return;
      }

      await api.reopenTask(task.id);

      if (fieldsChanged || updates.status !== "pending") {
        await api.updateTask(task.id, {
          date: nextDate,
          title: nextTitle,
          status: updates.status === "completed" ? "pending" : desiredPendingStatus,
          order: task.order,
          time: nextTime,
          description: descriptionValue,
          recurrence: nextRecurrence,
          location: task.location,
          tag: nextTag,
          notePath: task.notePath
        });
      }

      if (updates.status === "completed") {
        nextRecurringDateAfterCompletion = calculateNextOccurrenceDate(nextDate, nextRecurrence);
        await api.completeTask(task.id);
      }
    } else if (updates.status === "completed") {
      if (fieldsChanged) {
        await api.updateTask(task.id, {
          date: nextDate,
          title: nextTitle,
          status: task.status,
          order: task.order,
          time: nextTime,
          description: descriptionValue,
          recurrence: nextRecurrence,
          location: task.location,
          tag: nextTag,
          notePath: task.notePath
        });
      }
      nextRecurringDateAfterCompletion = calculateNextOccurrenceDate(nextDate, nextRecurrence);
      await api.completeTask(task.id);
    } else if (fieldsChanged || statusChanged) {
      await api.updateTask(task.id, {
        date: nextDate,
        title: nextTitle,
        status: desiredPendingStatus,
        order: task.order,
        time: nextTime,
        description: descriptionValue,
        recurrence: nextRecurrence,
        location: task.location,
        tag: nextTag,
        notePath: task.notePath
      });
    }

    if (closeAfterSave) {
      setSelectedTask(null);
      setSelectedTaskAnchorRect(null);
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
              recurrence: nextRecurrence,
              status: updates.status
            }
          : current
      );
    }

    await refreshAfterTaskMutation(task.date, nextRecurringDateAfterCompletion ?? nextDate);
  }

  return (
    <div className="app-shell">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        onOpenSettings={() => setShowSettings(true)}
        currentYear={currentYear}
        currentMonth={currentMonth}
        onPreviousMonth={handlePreviousMonth}
        onNextMonth={handleNextMonth}
      />

      {error ? <div className="panel error-banner">{error}</div> : null}

      <main className="main-layout">
        <section className="content-column">
          {loading && activeView !== "assistant" ? <div className="panel empty-state">Loading...</div> : null}
          {!loading && activeView === "week" ? (
            <Next7DaysView
              data={weekData}
              completedTasksByDate={weekCompletedByDate}
              getTagColor={getTagColor}
              onSelectTask={openTaskModal}
              onToggleTask={(task) => void handleToggleTask(task)}
              onMoveTaskToDate={(task, date, order) => void handleMoveTaskToDate(task, date, order)}
              inlineCreateDate={inlineCreateDate}
              onCreateForDate={openInlineCreateForDate}
              onCancelInlineCreate={() => setInlineCreateDate(null)}
              onSubmitInlineCreate={(date, title) => void handleCreateInlineTask(date, title)}
            />
          ) : null}
          {!loading && activeView === "calendar" ? (
            <CalendarView
              year={currentYear}
              month={currentMonth}
              tasksByDate={monthPendingByDate}
              getTagColor={getTagColor}
              onSelectTask={openTaskModal}
              onMoveTaskToDate={(task, date, order) => void handleMoveTaskToDate(task, date, order)}
              inlineCreateDate={inlineCreateDate}
              onCreateForDate={openInlineCreateForDate}
              onCancelInlineCreate={() => setInlineCreateDate(null)}
              onSubmitInlineCreate={(date, title) => void handleCreateInlineTask(date, title)}
            />
          ) : null}
          <section style={{ display: activeView === "assistant" ? "block" : "none", height: "100%", minHeight: 0, flex: 1 }}>
            <AssistantPanel onTasksMutated={refreshAfterAssistantTaskMutation} />
          </section>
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
