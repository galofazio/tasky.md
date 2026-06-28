import { useCallback, useEffect, useState } from "react";
import { tasksApi } from "../api/tasksApi";
import type { AllTasksResponse, TaskGroupBy, TaskQuery } from "../types/task.types";

function readQueryFromUrl(): { query: TaskQuery; groupBy: TaskGroupBy } {
  const params = new URLSearchParams(window.location.search);
  const numberValue = (key: string): number | undefined => {
    const value = params.get(key);
    return value && Number.isInteger(Number(value)) ? Number(value) : undefined;
  };
  return {
    query: {
      q: params.get("q") || undefined,
      statuses: params.getAll("status") as TaskQuery["statuses"],
      priorities: params.getAll("priority") as TaskQuery["priorities"],
      tags: params.getAll("tag"),
      date: params.get("date") || undefined,
      year: numberValue("year"),
      month: numberValue("month"),
      dateFrom: params.get("dateFrom") || undefined,
      dateTo: params.get("dateTo") || undefined,
      sort: (params.get("sort") as TaskQuery["sort"]) || undefined,
      direction: (params.get("direction") as TaskQuery["direction"]) || undefined
    },
    groupBy: (params.get("groupBy") as TaskGroupBy) || "none"
  };
}

function writeQueryToUrl(query: TaskQuery, groupBy: TaskGroupBy): void {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  query.statuses?.forEach((value) => params.append("status", value));
  query.priorities?.forEach((value) => params.append("priority", value));
  query.tags?.forEach((value) => params.append("tag", value));
  if (query.date) params.set("date", query.date);
  if (query.year !== undefined) params.set("year", String(query.year));
  if (query.month !== undefined) params.set("month", String(query.month));
  if (query.dateFrom) params.set("dateFrom", query.dateFrom);
  if (query.dateTo) params.set("dateTo", query.dateTo);
  if (query.sort) params.set("sort", query.sort);
  if (query.direction) params.set("direction", query.direction);
  if (groupBy !== "none") params.set("groupBy", groupBy);
  const search = params.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`);
}

export function useTaskBrowser() {
  const initial = readQueryFromUrl();
  const [query, setQueryState] = useState<TaskQuery>(initial.query);
  const [groupBy, setGroupByState] = useState<TaskGroupBy>(initial.groupBy);
  const [data, setData] = useState<AllTasksResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await tasksApi.getAllTasks(query));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    writeQueryToUrl(query, groupBy);
    void refresh();
  }, [groupBy, query, refresh]);

  useEffect(() => {
    const handlePopState = () => {
      const next = readQueryFromUrl();
      setQueryState(next.query);
      setGroupByState(next.groupBy);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    let timer = 0;
    const scheduleRefresh = () => {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(() => {
        void refresh();
        scheduleRefresh();
      }, nextMidnight.getTime() - now.getTime() + 1000);
    };
    scheduleRefresh();
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const updateQuery = useCallback((updates: Partial<TaskQuery>) => {
    setQueryState((current) => ({ ...current, ...updates }));
  }, []);

  const clearFilters = useCallback(() => {
    setQueryState({});
    setGroupByState("none");
  }, []);

  return { query, updateQuery, groupBy, setGroupBy: setGroupByState, data, loading, error, refresh, clearFilters };
}
