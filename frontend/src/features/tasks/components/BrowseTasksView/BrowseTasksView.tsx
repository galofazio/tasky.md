import { useMemo, type CSSProperties, type KeyboardEvent } from "react";
import type { TagSetting } from "../../../settings";
import type { AllTasksResponse, EffectiveTaskStatus, Task, TaskGroupBy, TaskQuery } from "../../types/task.types";
import { StatusCheckbox } from "../StatusCheckbox/StatusCheckbox";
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
  onToggleTask: (task: Task) => void;
};

const statusOptions: Array<{ value: EffectiveTaskStatus; label: string }> = [
  { value: "pending", label: "Todo" },
  { value: "inprogress", label: "In progress" },
  { value: "completed", label: "Done today" },
  { value: "archived", label: "Archived" }
];
function getStatusLabel(task: Task): string {
  return statusOptions.find((option) => option.value === (task.effectiveStatus ?? task.status))?.label ?? task.status;
}

function getNextStatusLabel(task: Task): string {
  if (task.status === "pending") {
    return "in progress";
  }
  if (task.status === "inprogress") {
    return "completed";
  }
  return "pending";
}

function handleRowKeyDown(event: KeyboardEvent<HTMLDivElement>, task: Task, onSelectTask: BrowseTasksViewProps["onSelectTask"]): void {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    onSelectTask(task, event.currentTarget.getBoundingClientRect());
  }
}

export function BrowseTasksView({ data, loading, query, groupBy, tags, selectedTaskId, onUpdateQuery, onGroupByChange, onSelectTask, onToggleTask }: BrowseTasksViewProps) {
  const tagColors = useMemo(
    () => new Map(tags.map((tag) => [tag.title.trim().toLowerCase(), tag.hex])),
    [tags]
  );
  const tagOrder = useMemo(
    () => new Map(tags.map((tag, index) => [tag.title.trim().toLowerCase(), index])),
    [tags]
  );
  const orderedTasks = useMemo(() => {
    const statusOrder: Record<EffectiveTaskStatus, number> = { pending: 1, inprogress: 2, completed: 3, archived: 4 };
    const getTagOrder = (task: Task) => tagOrder.get(task.tag?.trim().toLowerCase() ?? "") ?? Number.MAX_SAFE_INTEGER;
    return [...(data?.tasks ?? [])].sort((left, right) => {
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
  }, [data?.tasks, groupBy, query.direction, query.sort, tagOrder]);
  const browseColumns = useMemo(() => [
    {
      label: "Pending",
      tasks: orderedTasks.filter((task) => ["pending", "inprogress"].includes(task.effectiveStatus ?? task.status))
    },
    {
      label: "Done",
      tasks: orderedTasks.filter((task) => ["completed", "archived"].includes(task.effectiveStatus ?? task.status))
    }
  ], [orderedTasks]);

  const hasFilters = Boolean(query.q || query.statuses?.length || query.priorities?.length || query.tags?.length || query.date || query.year || query.month || query.dateFrom || query.dateTo || query.sort || query.direction || groupBy !== "none");
  const renderTaskRow = (task: Task) => {
    const tagColor = tagColors.get(task.tag?.trim().toLowerCase() ?? "") ?? "var(--main-text-2)";
    const priority = task.priority ?? "medium";

    return (
      <div
        role="button"
        tabIndex={0}
        className={`browse-task-row ${task.id === selectedTaskId ? "selected-task" : ""}`}
        key={task.id}
        style={{ "--task-accent": tagColor } as CSSProperties}
        onClick={(event) => onSelectTask(task, new DOMRect(event.clientX, event.clientY, 0, 0))}
        onKeyDown={(event) => handleRowKeyDown(event, task, onSelectTask)}
        data-task-open-target="true"
      >
        <span className="browse-task-flap" aria-hidden="true" />
        <StatusCheckbox status={task.status} onCycleStatus={() => onToggleTask(task)} label={`Change ${task.title} status to ${getNextStatusLabel(task)}`} />
        <span className="browse-title-cell">
          <strong className="browse-task-title">{task.title}</strong>
          <span className={`priority-icon priority-${priority} browse-priority-icon`} role="img" aria-label={`${priority} priority`} />
        </span>
        <span className={`browse-tag-pill ${task.tag ? "has-value" : ""}`}>{task.tag || "No tag"}</span>
        <span className="browse-task-right-meta">
          <span className="browse-date-time">{[task.date, task.time].filter(Boolean).join(" | ")}</span>
          <span className="browse-status-pill">{getStatusLabel(task)}</span>
        </span>
      </div>
    );
  };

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
      {!loading && !orderedTasks.length ? <div className="panel empty-state">No tasks match these filters.</div> : null}
      {!loading ? <div className="browse-columns">{browseColumns.map((column) => <section className="browse-group panel" key={column.label}><h2>{column.label}</h2><div className="browse-task-list">{column.tasks.length ? column.tasks.map(renderTaskRow) : <p className="muted browse-column-empty">No tasks.</p>}</div></section>)}</div> : null}
    </section>
  );
}
