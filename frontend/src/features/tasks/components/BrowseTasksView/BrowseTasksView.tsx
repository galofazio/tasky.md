import { useMemo, type CSSProperties } from "react";
import type { TagSetting } from "../../../settings";
import type { AllTasksResponse, EffectiveTaskStatus, Task, TaskGroupBy, TaskQuery } from "../../types/task.types";
import "./BrowseTasksView.css";

type BrowseTasksViewProps = {
  data: AllTasksResponse | null;
  loading: boolean;
  query: TaskQuery;
  groupBy: TaskGroupBy;
  tags: TagSetting[];
  selectedTaskId?: string;
  onUpdateQuery: (updates: Partial<TaskQuery>) => void;
  onGroupByChange: (groupBy: TaskGroupBy) => void;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
};

const statusOptions: Array<{ value: EffectiveTaskStatus; label: string }> = [
  { value: "pending", label: "Todo" },
  { value: "inprogress", label: "In progress" },
  { value: "completed", label: "Done today" },
  { value: "archived", label: "Archived" }
];
function getGroupLabel(task: Task, groupBy: TaskGroupBy): string {
  if (groupBy === "tag") return task.tag || "No tag";
  if (groupBy === "status") return statusOptions.find((option) => option.value === (task.effectiveStatus ?? task.status))?.label ?? task.status;
  return "Tasks";
}

export function BrowseTasksView({ data, loading, query, groupBy, tags, selectedTaskId, onUpdateQuery, onGroupByChange, onSelectTask }: BrowseTasksViewProps) {
  const tagColors = useMemo(
    () => new Map(tags.map((tag) => [tag.title.trim().toLowerCase(), tag.hex])),
    [tags]
  );
  const tagOrder = useMemo(
    () => new Map(tags.map((tag, index) => [tag.title.trim().toLowerCase(), index])),
    [tags]
  );
  const groups = useMemo(() => {
    const grouped = new Map<string, Task[]>();
    const statusOrder: Record<EffectiveTaskStatus, number> = { pending: 1, inprogress: 2, completed: 3, archived: 4 };
    const getTagOrder = (task: Task) => tagOrder.get(task.tag?.trim().toLowerCase() ?? "") ?? Number.MAX_SAFE_INTEGER;
    const orderedTasks = [...(data?.tasks ?? [])].sort((left, right) => {
      const groupedComparison = groupBy === "tag"
        ? getTagOrder(left) - getTagOrder(right)
        : groupBy === "status"
          ? statusOrder[left.effectiveStatus ?? left.status] - statusOrder[right.effectiveStatus ?? right.status]
          : 0;
      if (groupedComparison) return groupedComparison;
      if (query.sort !== "tag") return 0;
      const compared = getTagOrder(left) - getTagOrder(right);
      return query.direction === "desc" ? -compared : compared;
    });
    for (const task of orderedTasks) {
      const label = getGroupLabel(task, groupBy);
      const group = grouped.get(label) ?? [];
      group.push(task);
      grouped.set(label, group);
    }
    return Array.from(grouped.entries());
  }, [data?.tasks, groupBy, query.direction, query.sort, tagOrder]);

  const hasFilters = Boolean(query.q || query.statuses?.length || query.priorities?.length || query.tags?.length || query.date || query.year || query.month || query.dateFrom || query.dateTo || query.sort || query.direction || groupBy !== "none");

  return (
    <section className="browse-tasks-view">
      {hasFilters ? (
        <div className="browse-filter-chips" aria-label="Active filters">
          {query.q ? <button type="button" onClick={() => onUpdateQuery({ q: undefined })}>Text: {query.q} ×</button> : null}
          {query.date ? <button type="button" onClick={() => onUpdateQuery({ date: undefined })}>Date: {query.date} ×</button> : null}
          {query.dateFrom ? <button type="button" onClick={() => onUpdateQuery({ dateFrom: undefined })}>From: {query.dateFrom} ×</button> : null}
          {query.dateTo ? <button type="button" onClick={() => onUpdateQuery({ dateTo: undefined })}>To: {query.dateTo} ×</button> : null}
          {query.year ? <button type="button" onClick={() => onUpdateQuery({ year: undefined, month: undefined })}>Year: {query.year} ×</button> : null}
          {query.month ? <button type="button" onClick={() => onUpdateQuery({ month: undefined })}>Month: {query.month} ×</button> : null}
          {groupBy !== "none" ? <button type="button" onClick={() => onGroupByChange("none")}>Group: {groupBy} ×</button> : null}
        </div>
      ) : null}

      {data ? <div className="browse-counts">{statusOptions.map(({ value, label }) => <span key={value}>{label}: {data.counts[value]}</span>)}</div> : null}
      {loading ? <div className="panel empty-state">Loading...</div> : null}
      {!loading && !groups.length ? <div className="panel empty-state">No tasks match these filters.</div> : null}
      {!loading ? <div className="browse-groups">{groups.map(([label, tasks]) => <section className="browse-group panel" key={label}><h2>{label}</h2><div className="browse-task-list">{tasks.map((task) => <button type="button" className={`browse-task-row ${task.id === selectedTaskId ? "selected-task" : ""}`} key={task.id} style={{ "--task-accent": tagColors.get(task.tag?.trim().toLowerCase() ?? "") ?? "var(--main-text-2)" } as CSSProperties} onClick={(event) => onSelectTask(task, event.currentTarget.getBoundingClientRect())} data-task-open-target="true"><span className={`browse-priority priority-${task.priority ?? "medium"}`}>{task.priority ?? "medium"}</span><span className="browse-task-main"><strong>{task.title}</strong><small>{[task.date, task.time, task.tag].filter(Boolean).join(" | ")}</small></span><span className="browse-status">{getGroupLabel(task, "status")}</span></button>)}</div></section>)}</div> : null}
    </section>
  );
}
