import { useEffect, useMemo, useRef, useState } from "react";
import { usePresence } from "../../hooks/usePresence";
import "./TaskFilterBar.css";

type EffectiveTaskStatus = "pending" | "inprogress" | "completed" | "archived";
type TaskPriority = "low" | "medium" | "high";
type TaskGroupBy = "none" | "tag" | "status";
type TaskSort = "date" | "priority" | "status" | "tag";
type WeekLayoutMode = "grid" | "column";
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
  showWeekLayout: boolean;
  weekLayout: WeekLayoutMode;
  onToggleAdvanced: () => void;
  onUpdateBrowseQuery: (updates: Partial<TaskQuery>) => void;
  onGroupByChange: (groupBy: TaskGroupBy) => void;
  onWeekLayoutChange: (layout: WeekLayoutMode) => void;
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

type DateFilterProps = {
  label: string;
  value?: string;
  open: boolean;
  onToggle: () => void;
  onChange: (value?: string) => void;
};

const weekdayLabels = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

function parseDateString(value?: string): Date {
  if (!value) return new Date();
  const [year, month, day] = value.split("-").map(Number);
  const parsedDate = new Date(year, month - 1, day);
  return Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
}

function formatDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildCalendarDays(year: number, month: number): Array<Date | null> {
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  return Array.from({ length: totalCells }, (_, index) => {
    const dayNumber = index - startOffset + 1;
    if (dayNumber < 1 || dayNumber > daysInMonth) return null;
    return new Date(year, month, dayNumber);
  });
}

function FilterSelect({ id, label, value, options, open, onToggle, onChange }: FilterSelectProps) {
  const selectedLabel = options.find((option) => option.value === value)?.label ?? label;
  const menuPresence = usePresence(open ? true : null, 200);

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
      {menuPresence.value ? (
        <div className="task-filter-select-menu custom-scrollbar" data-presence={menuPresence.state} role="listbox" aria-label={label}>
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

function DateFilter({ label, value, open, onToggle, onChange }: DateFilterProps) {
  const selectedDate = useMemo(() => parseDateString(value), [value]);
  const [viewDate, setViewDate] = useState(selectedDate);
  const calendarDays = useMemo(() => buildCalendarDays(viewDate.getFullYear(), viewDate.getMonth()), [viewDate]);
  const monthLabel = viewDate.toLocaleDateString(undefined, { month: "short", year: "numeric" });
  const menuPresence = usePresence(open ? true : null, 200);

  useEffect(() => {
    if (open) setViewDate(selectedDate);
  }, [open, selectedDate]);

  return (
    <div className="task-filter-date-select">
      <button type="button" className="task-filter-date-button" onClick={onToggle} aria-label={label} aria-haspopup="dialog" aria-expanded={open}>
        <span>{label}</span>
        <strong>{value || "mm/dd/yyyy"}</strong>
        <span className="task-filter-select-chevron" aria-hidden="true" />
      </button>
      {menuPresence.value ? (
        <div className="task-filter-calendar-menu" data-presence={menuPresence.state}>
          <div className="task-filter-calendar-nav">
            <button type="button" onClick={() => setViewDate((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))}>‹</button>
            <span>{monthLabel}</span>
            <button type="button" onClick={() => setViewDate((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}>›</button>
          </div>
          <div className="task-filter-calendar-weekdays">
            {weekdayLabels.map((weekday) => <span key={weekday}>{weekday}</span>)}
          </div>
          <div className="task-filter-calendar-grid">
            {calendarDays.map((day, index) => {
              if (!day) return <span key={`empty-${index}`} className="task-filter-calendar-empty" />;
              const dayValue = formatDateString(day);
              return (
                <button
                  key={dayValue}
                  type="button"
                  className={dayValue === value ? "active" : ""}
                  onClick={() => onChange(dayValue)}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>
          {value ? <button type="button" className="task-filter-calendar-clear" onClick={() => onChange(undefined)}>Clear</button> : null}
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
  showWeekLayout,
  weekLayout,
  onToggleAdvanced,
  onUpdateBrowseQuery,
  onGroupByChange,
  onWeekLayoutChange,
  onChange
}: TaskFilterBarProps) {
  const [searchDraft, setSearchDraft] = useState(browseQuery.q ?? "");
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const filterBarRef = useRef<HTMLElement | null>(null);
  const advancedPresence = usePresence(showAdvanced && advanced ? true : null, 320);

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
  const selectDateValue = (onSelect: (value?: string) => void) => (value?: string) => {
    onSelect(value);
    setOpenMenu(null);
  };

  return (
    <section className="task-filter-bar" aria-label="Task filters" ref={filterBarRef}>
      <div className="task-filter-controls" id="task-filter-controls">
        {showAdvanced ? (
          <button
            type="button"
            className={`task-filter-advanced-toggle ${advanced ? "is-open" : ""}`}
            onClick={onToggleAdvanced}
            aria-label={advanced ? "Collapse advanced filters" : "Expand advanced filters"}
            aria-expanded={advanced}
          >
            <span aria-hidden="true" />
          </button>
        ) : null}
        {advancedPresence.value ? (
          <div className="task-filter-extra-controls" data-presence={advancedPresence.state}>
            <label className="task-filter-search-shell">
              <span className="sr-only">Search</span>
              <input
                className="task-filter-search"
                type="search"
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                placeholder="Search"
                aria-label="Search tasks"
              />
              {searchDraft ? <button type="button" onClick={() => setSearchDraft("")} aria-label="Clear search">×</button> : null}
            </label>
            <DateFilter
              label="From"
              value={browseQuery.dateFrom}
              open={openMenu === "from"}
              onToggle={() => toggleMenu("from")}
              onChange={selectDateValue((value) => onUpdateBrowseQuery({ dateFrom: value, date: undefined, year: undefined, month: undefined }))}
            />
            <DateFilter
              label="To"
              value={browseQuery.dateTo}
              open={openMenu === "to"}
              onToggle={() => toggleMenu("to")}
              onChange={selectDateValue((value) => onUpdateBrowseQuery({ dateTo: value, date: undefined, year: undefined, month: undefined }))}
            />
          </div>
        ) : null}
        <div className="task-filter-main-group">
          {showWeekLayout ? (
            <FilterSelect
              id="week-layout"
              label="View"
              value={weekLayout}
              open={openMenu === "week-layout"}
              onToggle={() => toggleMenu("week-layout")}
              onChange={selectValue((value) => onWeekLayoutChange(value as WeekLayoutMode))}
              options={[
                { value: "grid", label: "Grid" },
                { value: "column", label: "Column" }
              ]}
            />
          ) : null}
          <FilterSelect id="status" label="Status" value={filters.status} open={openMenu === "status"} onToggle={() => toggleMenu("status")} onChange={selectValue((value) => onChange({ ...filters, status: value as TaskFilters["status"] }))} options={[{ value: "", label: "Status" }, { value: "pending", label: "Todo" }, { value: "inprogress", label: "In progress" }, { value: "completed", label: "Completed" }, { value: "archived", label: "Archived" }]} />
          <FilterSelect id="priority" label="Priority" value={filters.priority} open={openMenu === "priority"} onToggle={() => toggleMenu("priority")} onChange={selectValue((value) => onChange({ ...filters, priority: value as TaskFilters["priority"] }))} options={[{ value: "", label: "Priority" }, { value: "high", label: "High" }, { value: "medium", label: "Medium" }, { value: "low", label: "Low" }]} />
          <FilterSelect id="tags" label="Tags" value={filters.tag} open={openMenu === "tags"} onToggle={() => toggleMenu("tags")} onChange={selectValue((value) => onChange({ ...filters, tag: value }))} options={[{ value: "", label: "Tags" }, ...tags.map((tag) => ({ value: tag.title, label: tag.title }))]} />
          <FilterSelect id="sort" label="Sort" value={browseQuery.sort ?? "date"} open={openMenu === "sort"} onToggle={() => toggleMenu("sort")} onChange={selectValue((value) => onUpdateBrowseQuery({ sort: value as TaskQuery["sort"] }))} options={[{ value: "date", label: "Sort: Time" }, { value: "priority", label: "Sort: Priority" }, { value: "status", label: "Sort: Status" }, { value: "tag", label: "Sort: Tag" }]} />
          <FilterSelect id="direction" label="Direction" value={browseQuery.direction ?? (browseQuery.sort === "priority" ? "desc" : "asc")} open={openMenu === "direction"} onToggle={() => toggleMenu("direction")} onChange={selectValue((value) => onUpdateBrowseQuery({ direction: value as TaskQuery["direction"] }))} options={[{ value: "asc", label: "Ascending" }, { value: "desc", label: "Descending" }]} />
          <FilterSelect id="group" label="Group" value={groupBy} open={openMenu === "group"} onToggle={() => toggleMenu("group")} onChange={selectValue((value) => onGroupByChange(value as TaskGroupBy))} options={[{ value: "none", label: "Group: None" }, { value: "tag", label: "Group: Tag" }, { value: "status", label: "Group: Status" }]} />
        </div>
      </div>
    </section>
  );
}
