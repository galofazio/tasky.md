import { useEffect, useRef, useState } from "react";
import "./TaskFilterBar.css";

type EffectiveTaskStatus = "pending" | "inprogress" | "completed" | "archived";
type TaskPriority = "low" | "medium" | "high";
type TaskGroupBy = "none" | "tag" | "status";
type TaskSort = "date" | "priority" | "status" | "tag";
type TaskQuery = {
  q?: string;
  date?: string;
  year?: number;
  month?: number;
  dateFrom?: string;
  dateTo?: string;
  sort?: TaskSort;
  direction?: "asc" | "desc";
};
type FilterTag = { title: string; hex: string };

export type TaskFilters = {
  status: EffectiveTaskStatus | "";
  priority: TaskPriority | "";
  tag: string;
};

type TaskFilterBarProps = {
  filters: TaskFilters;
  tags: FilterTag[];
  advanced: boolean;
  showAdvanced: boolean;
  browseQuery: TaskQuery;
  groupBy: TaskGroupBy;
  onToggleAdvanced: () => void;
  onUpdateBrowseQuery: (updates: Partial<TaskQuery>) => void;
  onGroupByChange: (groupBy: TaskGroupBy) => void;
  onChange: (filters: TaskFilters) => void;
};

type FilterOption = { value: string; label: string };

type FilterSelectProps = {
  id: string;
  label: string;
  value: string;
  options: FilterOption[];
  open: boolean;
  onToggle: () => void;
  onChange: (value: string) => void;
};

function FilterSelect({ id, label, value, options, open, onToggle, onChange }: FilterSelectProps) {
  const selectedLabel = options.find((option) => option.value === value)?.label ?? label;

  return (
    <div className="task-filter-select">
      <button
        className="task-filter-select-button"
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={onToggle}
      >
        <span>{selectedLabel}</span>
        <span className="task-filter-select-chevron" aria-hidden="true" />
      </button>
      {open ? (
        <div className="task-filter-select-menu custom-scrollbar" role="listbox" aria-label={label}>
          {options.map((option) => (
            <button
              key={option.value || `${id}-all`}
              className={option.value === value ? "active" : ""}
              type="button"
              role="option"
              aria-selected={option.value === value}
              onClick={() => onChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function TaskFilterBar({
  filters,
  tags,
  advanced,
  showAdvanced,
  browseQuery,
  groupBy,
  onToggleAdvanced,
  onUpdateBrowseQuery,
  onGroupByChange,
  onChange
}: TaskFilterBarProps) {
  const [searchDraft, setSearchDraft] = useState(browseQuery.q ?? "");
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const filterBarRef = useRef<HTMLElement | null>(null);

  useEffect(() => setSearchDraft(browseQuery.q ?? ""), [browseQuery.q]);
  useEffect(() => {
    const timer = window.setTimeout(
      () => onUpdateBrowseQuery({ q: searchDraft.trim() || undefined }),
      250
    );
    return () => window.clearTimeout(timer);
  }, [onUpdateBrowseQuery, searchDraft]);

  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!filterBarRef.current?.contains(event.target as Node)) setOpenMenu(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu]);

  const toggleMenu = (menu: string) => setOpenMenu((current) => current === menu ? null : menu);
  const selectValue = (onSelect: (value: string) => void) => (value: string) => {
    onSelect(value);
    setOpenMenu(null);
  };

  return (
    <section className="task-filter-bar" aria-label="Task filters" ref={filterBarRef}>
      <div className="task-filter-controls" id="task-filter-controls">
        <FilterSelect id="status" label="Status" value={filters.status} open={openMenu === "status"} onToggle={() => toggleMenu("status")} onChange={selectValue((value) => onChange({ ...filters, status: value as TaskFilters["status"] }))} options={[{ value: "", label: "Status" }, { value: "pending", label: "Todo" }, { value: "inprogress", label: "In progress" }, { value: "completed", label: "Completed" }, { value: "archived", label: "Archived" }]} />
        <FilterSelect id="priority" label="Priority" value={filters.priority} open={openMenu === "priority"} onToggle={() => toggleMenu("priority")} onChange={selectValue((value) => onChange({ ...filters, priority: value as TaskFilters["priority"] }))} options={[{ value: "", label: "Priority" }, { value: "high", label: "High" }, { value: "medium", label: "Medium" }, { value: "low", label: "Low" }]} />
        <FilterSelect id="tags" label="Tags" value={filters.tag} open={openMenu === "tags"} onToggle={() => toggleMenu("tags")} onChange={selectValue((value) => onChange({ ...filters, tag: value }))} options={[{ value: "", label: "Tags" }, ...tags.map((tag) => ({ value: tag.title, label: tag.title }))]} />
        <FilterSelect id="sort" label="Sort" value={browseQuery.sort ?? "date"} open={openMenu === "sort"} onToggle={() => toggleMenu("sort")} onChange={selectValue((value) => onUpdateBrowseQuery({ sort: value as TaskQuery["sort"] }))} options={[{ value: "date", label: "Sort: Date" }, { value: "priority", label: "Sort: Priority" }, { value: "status", label: "Sort: Status" }, { value: "tag", label: "Sort: Tag" }]} />
        <FilterSelect id="group" label="Group" value={groupBy} open={openMenu === "group"} onToggle={() => toggleMenu("group")} onChange={selectValue((value) => onGroupByChange(value as TaskGroupBy))} options={[{ value: "none", label: "Group: None" }, { value: "tag", label: "Group: Tag" }, { value: "status", label: "Group: Status" }]} />
        {showAdvanced ? (
          <label className="task-filter-advanced">
            <input type="checkbox" checked={advanced} onChange={onToggleAdvanced} />
            <span aria-hidden="true" />
            Advanced
          </label>
        ) : null}
        {showAdvanced && advanced ? (
          <div className="task-filter-extra-controls">
            <label>
              <span className="sr-only">Search</span>
              <input
                className="task-filter-search"
                type="search"
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                placeholder="Search"
                aria-label="Search tasks"
              />
            </label>
            <label className="task-filter-date-control">
              <span>From</span>
              <input
                type="date"
                value={browseQuery.dateFrom ?? ""}
                aria-label="From"
                onChange={(event) => onUpdateBrowseQuery({
                  dateFrom: event.target.value || undefined,
                  date: undefined,
                  year: undefined,
                  month: undefined
                })}
              />
            </label>
            <label className="task-filter-date-control">
              <span>To</span>
              <input
                type="date"
                value={browseQuery.dateTo ?? ""}
                aria-label="To"
                onChange={(event) => onUpdateBrowseQuery({
                  dateTo: event.target.value || undefined,
                  date: undefined,
                  year: undefined,
                  month: undefined
                })}
              />
            </label>
            <FilterSelect id="direction" label="Direction" value={browseQuery.direction ?? (browseQuery.sort === "priority" ? "desc" : "asc")} open={openMenu === "direction"} onToggle={() => toggleMenu("direction")} onChange={selectValue((value) => onUpdateBrowseQuery({ direction: value as TaskQuery["direction"] }))} options={[{ value: "asc", label: "Ascending" }, { value: "desc", label: "Descending" }]} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
