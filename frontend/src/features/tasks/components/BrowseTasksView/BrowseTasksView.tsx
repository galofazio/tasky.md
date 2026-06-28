import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import type { TagSetting } from "../../../settings";
import type { AllTasksResponse, EffectiveTaskStatus, Task, TaskGroupBy, TaskPriority, TaskQuery } from "../../types/task.types";
import "./BrowseTasksView.css";

type BrowseTasksViewProps = {
  data: AllTasksResponse | null;
  loading: boolean;
  query: TaskQuery;
  groupBy: TaskGroupBy;
  tags: TagSetting[];
  onUpdateQuery: (updates: Partial<TaskQuery>) => void;
  onGroupByChange: (groupBy: TaskGroupBy) => void;
  onClear: () => void;
  onSelectTask: (task: Task, anchorRect: DOMRect) => void;
};

const statusOptions: Array<{ value: EffectiveTaskStatus; label: string }> = [
  { value: "pending", label: "Todo" },
  { value: "inprogress", label: "In progress" },
  { value: "completed", label: "Done today" },
  { value: "archived", label: "Archived" }
];
const priorityOptions: TaskPriority[] = ["high", "medium", "low"];

function selectedValues<T extends string>(event: ChangeEvent<HTMLSelectElement>): T[] {
  return Array.from(event.target.selectedOptions, (option) => option.value as T);
}

function getGroupLabel(task: Task, groupBy: TaskGroupBy): string {
  if (groupBy === "tag") return task.tag || "No tag";
  if (groupBy === "status") return statusOptions.find((option) => option.value === (task.effectiveStatus ?? task.status))?.label ?? task.status;
  return "Tasks";
}

export function BrowseTasksView({ data, loading, query, groupBy, tags, onUpdateQuery, onGroupByChange, onClear, onSelectTask }: BrowseTasksViewProps) {
  const [searchDraft, setSearchDraft] = useState(query.q ?? "");
  const [filtersOpen, setFiltersOpen] = useState(true);

  useEffect(() => setSearchDraft(query.q ?? ""), [query.q]);
  useEffect(() => {
    const timer = window.setTimeout(() => onUpdateQuery({ q: searchDraft.trim() || undefined }), 250);
    return () => window.clearTimeout(timer);
  }, [onUpdateQuery, searchDraft]);

  const groups = useMemo(() => {
    const grouped = new Map<string, Task[]>();
    for (const task of data?.tasks ?? []) {
      const label = getGroupLabel(task, groupBy);
      const group = grouped.get(label) ?? [];
      group.push(task);
      grouped.set(label, group);
    }
    return Array.from(grouped.entries());
  }, [data?.tasks, groupBy]);

  const hasFilters = Boolean(query.q || query.statuses?.length || query.priorities?.length || query.tags?.length || query.date || query.year || query.month || query.dateFrom || query.dateTo || query.sort || query.direction || groupBy !== "none");
  const removeArrayValue = <T extends string>(key: "statuses" | "priorities" | "tags", values: T[] | undefined, value: T) => {
    onUpdateQuery({ [key]: values?.filter((candidate) => candidate !== value) } as Partial<TaskQuery>);
  };

  return (
    <section className="browse-tasks-view">
      <div className={`browse-filter-panel panel ${filtersOpen ? "is-open" : ""}`}>
        <button
          className="browse-filter-toggle"
          type="button"
          aria-expanded={filtersOpen}
          aria-controls="browse-filters"
          onClick={() => setFiltersOpen((current) => !current)}
        >
          <span className="browse-filter-chevron" aria-hidden="true" />
          <span>Filters</span>
          {hasFilters ? <span className="browse-filter-active">Active</span> : null}
        </button>
        <div className="browse-toolbar" id="browse-filters" hidden={!filtersOpen}>
        <input className="browse-search" type="search" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Search tasks" aria-label="Search tasks" />
        <label>Status<select multiple value={query.statuses ?? []} onChange={(event) => onUpdateQuery({ statuses: selectedValues<EffectiveTaskStatus>(event) })}>{statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label>Priority<select multiple value={query.priorities ?? []} onChange={(event) => onUpdateQuery({ priorities: selectedValues<TaskPriority>(event) })}>{priorityOptions.map((priority) => <option key={priority} value={priority}>{priority}</option>)}</select></label>
        <label>Tag<select multiple value={query.tags ?? []} onChange={(event) => onUpdateQuery({ tags: selectedValues<string>(event) })}>{tags.map((tag) => <option key={tag.title} value={tag.title}>{tag.title}</option>)}</select></label>
        <label>Exact date<input type="date" value={query.date ?? ""} onChange={(event) => onUpdateQuery({ date: event.target.value || undefined, year: undefined, month: undefined, dateFrom: undefined, dateTo: undefined })} /></label>
        <label>From<input type="date" value={query.dateFrom ?? ""} onChange={(event) => onUpdateQuery({ dateFrom: event.target.value || undefined, date: undefined, year: undefined, month: undefined })} /></label>
        <label>To<input type="date" value={query.dateTo ?? ""} onChange={(event) => onUpdateQuery({ dateTo: event.target.value || undefined, date: undefined, year: undefined, month: undefined })} /></label>
        <label>Year<input type="number" min="1" value={query.year ?? ""} onChange={(event) => onUpdateQuery({ year: event.target.value ? Number(event.target.value) : undefined, date: undefined, dateFrom: undefined, dateTo: undefined, month: event.target.value ? query.month : undefined })} /></label>
        <label>Month<select value={query.month ?? ""} disabled={!query.year} onChange={(event) => onUpdateQuery({ month: event.target.value ? Number(event.target.value) : undefined })}><option value="">All</option>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select></label>
        <label>Sort<select value={query.sort ?? "date"} onChange={(event) => onUpdateQuery({ sort: event.target.value as TaskQuery["sort"] })}><option value="date">Date</option><option value="priority">Priority</option><option value="status">Status</option></select></label>
        <label>Direction<select value={query.direction ?? (query.sort === "priority" ? "desc" : "asc")} onChange={(event) => onUpdateQuery({ direction: event.target.value as TaskQuery["direction"] })}><option value="asc">Ascending</option><option value="desc">Descending</option></select></label>
        <label>Group<select value={groupBy} onChange={(event) => onGroupByChange(event.target.value as TaskGroupBy)}><option value="none">None</option><option value="tag">Tag</option><option value="status">Status</option></select></label>
        <button className="secondary-button" type="button" onClick={() => onUpdateQuery({ statuses: ["archived"] })}>Archived</button>
        {hasFilters ? <button className="secondary-button" type="button" onClick={onClear}>Clear filters</button> : null}
        </div>
      </div>

      {hasFilters ? (
        <div className="browse-filter-chips" aria-label="Active filters">
          {query.q ? <button type="button" onClick={() => { setSearchDraft(""); onUpdateQuery({ q: undefined }); }}>Text: {query.q} ×</button> : null}
          {query.statuses?.map((status) => <button type="button" key={`status-${status}`} onClick={() => removeArrayValue("statuses", query.statuses, status)}>Status: {status} ×</button>)}
          {query.priorities?.map((priority) => <button type="button" key={`priority-${priority}`} onClick={() => removeArrayValue("priorities", query.priorities, priority)}>Priority: {priority} ×</button>)}
          {query.tags?.map((tag) => <button type="button" key={`tag-${tag}`} onClick={() => removeArrayValue("tags", query.tags, tag)}>Tag: {tag} ×</button>)}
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
      {!loading ? <div className="browse-groups">{groups.map(([label, tasks]) => <section className="browse-group panel" key={label}><h2>{label}</h2><div className="browse-task-list">{tasks.map((task) => <button type="button" className="browse-task-row" key={task.id} onClick={(event) => onSelectTask(task, event.currentTarget.getBoundingClientRect())} data-task-open-target="true"><span className={`browse-priority priority-${task.priority ?? "medium"}`}>{task.priority ?? "medium"}</span><span className="browse-task-main"><strong>{task.title}</strong><small>{[task.date, task.time, task.tag].filter(Boolean).join(" | ")}</small></span><span className="browse-status">{getGroupLabel(task, "status")}</span></button>)}</div></section>)}</div> : null}
    </section>
  );
}
