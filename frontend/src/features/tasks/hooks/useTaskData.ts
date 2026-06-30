import { useCallback, useEffect, useMemo, useState } from "react";
import { tasksApi } from "../api/tasksApi";
import type { Task, WeekResponse } from "../types/task.types";
import { buildCalendarDays } from "../utils/taskDates";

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

export function useTaskData(currentYear: number, currentMonth: number) {
  const [todayKey, setTodayKey] = useState(() => toLocalDateString(new Date()));
  const [weekPendingByDate, setWeekPendingByDate] = useState<Record<string, Task[]>>({});
  const [weekCompletedByDate, setWeekCompletedByDate] = useState<Record<string, Task[]>>({});
  const [overdueTasks, setOverdueTasks] = useState<Task[]>([]);
  const [monthPendingByDate, setMonthPendingByDate] = useState<Record<string, Task[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const weekDates = useMemo(() => buildNext7Dates(), [todayKey]);
  const visibleCalendarDates = useMemo(
    () => buildCalendarDays(currentYear, currentMonth).map((day) => day.date),
    [currentMonth, currentYear]
  );

  useEffect(() => {
    let timer = 0;
    const scheduleNextDay = () => {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(() => {
        setTodayKey(toLocalDateString(new Date()));
        scheduleNextDay();
      }, nextMidnight.getTime() - now.getTime() + 1000);
    };
    scheduleNextDay();
    return () => window.clearTimeout(timer);
  }, []);

  const weekData: WeekResponse = useMemo(
    () => ({
      overdue: overdueTasks.filter((task) => task.date < todayKey),
      days: weekDates.map((date) => ({
        date,
        tasks: weekPendingByDate[date] ?? []
      }))
    }),
    [overdueTasks, todayKey, weekDates, weekPendingByDate]
  );

  const refreshOverdue = useCallback(async () => {
    const response = await tasksApi.getOverdueTasks();
    setOverdueTasks(response.tasks);
  }, []);

  const refreshWeekDates = useCallback(async (dates: string[]) => {
    if (!dates.length) {
      return;
    }

    const responses = await Promise.all(Array.from(new Set(dates)).map((date) => tasksApi.getTasksForDate(date)));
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

  const refreshMonth = useCallback(async () => {
    const response = await tasksApi.getAllTasks({
      dateFrom: visibleCalendarDates[0],
      dateTo: visibleCalendarDates.at(-1)
    });
    setMonthPendingByDate(
      response.pending.reduce<Record<string, Task[]>>((tasksByDate, task) => {
        (tasksByDate[task.date] ??= []).push(task);
        return tasksByDate;
      }, {})
    );
  }, [visibleCalendarDates]);

  const isDateInVisibleWeek = useCallback((date: string) => weekDates.includes(date), [weekDates]);
  const isDateInVisibleCalendar = useCallback((date: string) => visibleCalendarDates.includes(date), [visibleCalendarDates]);

  const refreshAfterTaskMutation = useCallback(
    async (previousDate: string, nextDate?: string) => {
      const affectedDates = Array.from(new Set([previousDate, nextDate].filter((date): date is string => Boolean(date))));
      const visibleWeekDates = affectedDates.filter(isDateInVisibleWeek);

      if (visibleWeekDates.length) {
        await refreshWeekDates(visibleWeekDates);
      }

      await refreshOverdue();

      if (affectedDates.some(isDateInVisibleCalendar)) {
        await refreshMonth();
      }
    },
    [isDateInVisibleCalendar, isDateInVisibleWeek, refreshMonth, refreshOverdue, refreshWeekDates]
  );

  const refreshAfterAssistantTaskMutation = useCallback(async () => {
    try {
      await Promise.all([refreshVisibleWeek(), refreshMonth()]);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Request failed");
    }
  }, [refreshMonth, refreshVisibleWeek]);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      setError("");
      try {
        await Promise.all([refreshVisibleWeek(), refreshMonth()]);
      } catch (caughtError) {
        setError(caughtError instanceof Error ? caughtError.message : "Request failed");
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshMonth, refreshVisibleWeek]);

  return {
    weekData,
    weekCompletedByDate,
    monthPendingByDate,
    loading,
    error,
    refreshAfterTaskMutation,
    refreshAfterAssistantTaskMutation
  };
}
