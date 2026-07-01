import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { AssistantPanel } from "../features/assistant";
import { SettingsModal, useSettingsWorkspace } from "../features/settings";
import { BrowseTasksView, CalendarView, Next7DaysView, TaskModal, useTaskWorkspace, type Task } from "../features/tasks";
import { Header } from "../shared/ui/Header/Header";
import { usePresence } from "../shared/hooks/usePresence";
import { TaskFilterBar, type TaskFilters } from "../shared/ui/TaskFilterBar/TaskFilterBar";
import { ToastViewport } from "../shared/ui/Toast/ToastViewport";
import { useToasts } from "../shared/ui/Toast/useToasts";
import { TaskContextMenu } from "../features/tasks/components/TaskContextMenu/TaskContextMenu";
import "./App.css";

export default function App() {
  const [activeView, setActiveView] = useState<"week" | "calendar" | "browse" | "assistant">("week");
  const [weekLayout, setWeekLayout] = useState<"grid" | "column">("grid");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<TaskFilters>({ status: "", priority: "", tag: "" });
  const [taskContextMenu, setTaskContextMenu] = useState<{ task: Task; x: number; y: number } | null>(null);
  const toast = useToasts();
  const tasks = useTaskWorkspace(toast.notify);
  const settings = useSettingsWorkspace(toast.notify);
  const error = tasks.error || settings.error || (activeView === "browse" ? tasks.browser.error : "");
  const loading = tasks.loading || settings.loading;
  const lastToastedError = useRef("");
  const visibleFilters = usePresence(filtersOpen && activeView !== "assistant" ? true : null, 320);
  const visibleTask = usePresence(tasks.selectedTask);
  const visibleSettings = usePresence(settings.showSettings ? true : null);
  const visibleTaskAnchorRect = useRef<DOMRect | null>(null);
  if (tasks.selectedTask) visibleTaskAnchorRect.current = tasks.selectedTaskAnchorRect;

  useEffect(() => {
    if (!error) {
      lastToastedError.current = "";
      return;
    }

    if (lastToastedError.current !== error) {
      lastToastedError.current = error;
      toast.notify("error", error);
    }
  }, [error, toast.notify]);

  const matchesFilters = (task: Task) =>
    (!filters.status || (task.effectiveStatus ?? task.status) === filters.status) &&
    (!filters.priority || task.priority === filters.priority) &&
    (!filters.tag || task.tag === filters.tag);

  const sortTasks = (taskList: Task[]) => {
    const sort = tasks.browser.query.sort ?? "date";
    const direction = tasks.browser.query.direction ?? (sort === "priority" ? "desc" : "asc");
    const priorityRank = { low: 1, medium: 2, high: 3 };
    const statusRank = { pending: 1, inprogress: 2, completed: 3, archived: 4 };
    const tagRank = new Map(settings.settings.tags.map((tag, index) => [tag.title.trim().toLowerCase(), index]));
    const getTagRank = (task: Task) => tagRank.get(task.tag?.trim().toLowerCase() ?? "") ?? Number.MAX_SAFE_INTEGER;

    return [...taskList].sort((left, right) => {
      const grouped = tasks.browser.groupBy === "tag"
        ? getTagRank(left) - getTagRank(right)
        : tasks.browser.groupBy === "status"
          ? statusRank[left.effectiveStatus ?? left.status] - statusRank[right.effectiveStatus ?? right.status]
          : 0;
      if (grouped) return grouped;

      let compared = 0;
      if (sort === "priority") {
        compared = priorityRank[left.priority ?? "medium"] - priorityRank[right.priority ?? "medium"];
      } else if (sort === "status") {
        compared = statusRank[left.effectiveStatus ?? left.status] - statusRank[right.effectiveStatus ?? right.status];
      } else if (sort === "tag") {
        compared = getTagRank(left) - getTagRank(right);
      } else {
        compared = left.date.localeCompare(right.date) || (left.order ?? 0) - (right.order ?? 0) || (left.time ?? "").localeCompare(right.time ?? "");
      }
      return direction === "desc" ? -compared : compared;
    });
  };

  const filteredWeekData = useMemo(() => tasks.weekData ? ({
    ...tasks.weekData,
    overdue: sortTasks(tasks.weekData.overdue.filter(matchesFilters)),
    days: tasks.weekData.days.map((day) => ({ ...day, tasks: sortTasks(day.tasks.filter(matchesFilters)) }))
  }) : null, [tasks.weekData, filters, tasks.browser.query.sort, tasks.browser.query.direction, tasks.browser.groupBy, settings.settings.tags]);

  const filteredWeekCompletedByDate = useMemo(() => Object.fromEntries(
    Object.entries(tasks.weekCompletedByDate).map(([date, dateTasks]) => [date, sortTasks(dateTasks.filter(matchesFilters))])
  ), [tasks.weekCompletedByDate, filters, tasks.browser.query.sort, tasks.browser.query.direction, tasks.browser.groupBy, settings.settings.tags]);

  const filteredMonthPendingByDate = useMemo(() => Object.fromEntries(
    Object.entries(tasks.monthPendingByDate).map(([date, dateTasks]) => [date, sortTasks(dateTasks.filter(matchesFilters))])
  ), [tasks.monthPendingByDate, filters, tasks.browser.query.sort, tasks.browser.query.direction, tasks.browser.groupBy, settings.settings.tags]);

  const tasksById = useMemo(() => {
    const allTasks = [
      ...(tasks.weekData?.overdue ?? []),
      ...(tasks.weekData?.days.flatMap((day) => day.tasks) ?? []),
      ...Object.values(tasks.weekCompletedByDate).flat(),
      ...Object.values(tasks.monthPendingByDate).flat(),
      ...(tasks.browser.data?.tasks ?? [])
    ];
    return new Map(allTasks.map((task) => [task.id, task]));
  }, [tasks.weekData, tasks.weekCompletedByDate, tasks.monthPendingByDate, tasks.browser.data]);

  const closeTaskContextMenu = useCallback(() => setTaskContextMenu(null), []);

  function handleTaskContextMenu(event: MouseEvent<HTMLElement>) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const taskElement = target.closest<HTMLElement>("[data-task-id]");
    const task = taskElement?.dataset.taskId ? tasksById.get(taskElement.dataset.taskId) : undefined;
    if (!task) return;

    event.preventDefault();
    setTaskContextMenu({ task, x: event.clientX, y: event.clientY });
  }

  function handleFiltersChange(nextFilters: TaskFilters) {
    setFilters(nextFilters);
    tasks.browser.updateQuery({
      statuses: nextFilters.status ? [nextFilters.status] : undefined,
      priorities: nextFilters.priority ? [nextFilters.priority] : undefined,
      tags: nextFilters.tag ? [nextFilters.tag] : undefined
    });
  }

  return (
    <div className="app-shell">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        filtersOpen={filtersOpen}
        onToggleFilters={() => setFiltersOpen((current) => !current)}
        settingsActive={settings.showSettings}
        onOpenSettings={() => settings.setShowSettings(true)}
        currentYear={tasks.currentYear}
        currentMonth={tasks.currentMonth}
        onPreviousMonth={tasks.handlePreviousMonth}
        onNextMonth={tasks.handleNextMonth}
      />

      {visibleFilters.value ? (
        <div className="filter-presence" data-presence={visibleFilters.state}>
          <TaskFilterBar
            filters={filters}
            tags={settings.settings.tags}
            advanced={advancedFiltersOpen}
            showAdvanced={activeView === "browse"}
            browseQuery={tasks.browser.query}
            groupBy={tasks.browser.groupBy}
            showWeekLayout={activeView === "week"}
            weekLayout={weekLayout}
            onToggleAdvanced={() => setAdvancedFiltersOpen((current) => !current)}
            onUpdateBrowseQuery={tasks.browser.updateQuery}
            onGroupByChange={tasks.browser.setGroupBy}
            onWeekLayoutChange={setWeekLayout}
            onChange={handleFiltersChange}
          />
        </div>
      ) : null}

      <main className={`main-layout main-layout-${activeView}`}>
        <section className="content-column" data-view={activeView} onContextMenu={handleTaskContextMenu}>
          {loading && activeView !== "assistant" ? (
            <div className="panel empty-state">Loading...</div>
          ) : null}

          {!loading && activeView === "week" ? (
            <Next7DaysView
              data={filteredWeekData}
              layout={weekLayout}
              completedTasksByDate={filteredWeekCompletedByDate}
              tags={settings.settings.tags}
              selectedTaskId={tasks.selectedTask?.id}
              getTagColor={settings.getTagColor}
              onSelectTask={tasks.openTaskModal}
              onToggleTask={(task) => void tasks.handleToggleTask(task)}
              onMoveTaskToDate={(task, date, order) => void tasks.handleMoveTaskToDate(task, date, order)}
              inlineCreateDate={tasks.inlineCreateDate}
              onCreateForDate={tasks.setInlineCreateDate}
              onCancelInlineCreate={() => tasks.setInlineCreateDate(null)}
              onSubmitInlineCreate={(date, draft) => void tasks.handleCreateInlineTask(date, draft)}
            />
          ) : null}

          {!loading && activeView === "calendar" ? (
            <CalendarView
              key={`${tasks.currentYear}-${tasks.currentMonth}`}
              year={tasks.currentYear}
              month={tasks.currentMonth}
              tasksByDate={filteredMonthPendingByDate}
              tags={settings.settings.tags}
              selectedTaskId={tasks.selectedTask?.id}
              getTagColor={settings.getTagColor}
              onSelectTask={tasks.openTaskModal}
              onMoveTaskToDate={(task, date, order) => void tasks.handleMoveTaskToDate(task, date, order)}
              inlineCreateDate={tasks.inlineCreateDate}
              onCreateForDate={tasks.setInlineCreateDate}
              onCancelInlineCreate={() => tasks.setInlineCreateDate(null)}
              onSubmitInlineCreate={(date, draft) => void tasks.handleCreateInlineTask(date, draft)}
            />
          ) : null}

          {activeView === "browse" ? (
            <BrowseTasksView
              data={tasks.browser.data}
              loading={tasks.browser.loading}
              query={tasks.browser.query}
              groupBy={tasks.browser.groupBy}
              tags={settings.settings.tags}
              filters={filters}
              selectedTaskId={tasks.selectedTask?.id}
              onUpdateQuery={tasks.browser.updateQuery}
              onChangeFilters={handleFiltersChange}
              onGroupByChange={tasks.browser.setGroupBy}
              onSelectTask={tasks.openTaskModal}
              onToggleTask={(task) => void tasks.handleToggleTask(task)}
            />
          ) : null}

          <section
            className={`assistant-view ${activeView === "assistant" ? "is-active" : ""}`}
            style={{
              display: activeView === "assistant" ? "block" : "none",
              height: "100%",
              minHeight: 0,
              flex: 1
            }}
          >
            <AssistantPanel
              onTasksMutated={tasks.refreshAfterAssistantTaskMutation}
              onChatDeleted={(message) => toast.notify("success", message)}
            />
          </section>
        </section>
      </main>

      {visibleTask.value ? (
        <div className="modal-presence task-modal-presence" data-presence={visibleTask.state}>
          <TaskModal
            key={visibleTask.value.id}
            task={visibleTask.value}
            tags={settings.settings.tags}
            anchorRect={visibleTaskAnchorRect.current}
            onCancel={tasks.closeTaskModal}
            onSave={(task, updates, options) => void tasks.handleSaveFromTaskModal(task, updates, options)}
            onDelete={(task) => void tasks.handleDeleteTask(task)}
            onValidationError={(message) => toast.notify("error", message)}
          />
        </div>
      ) : null}

      {visibleSettings.value ? (
        <div className="modal-presence settings-modal-presence" data-presence={visibleSettings.state}>
          <SettingsModal
            settings={settings.settings}
            onClose={() => settings.setShowSettings(false)}
            onSubmit={settings.handleSaveSettings}
            onValidationError={(message) => toast.notify("error", message)}
            onNotice={(message) => toast.notify("warning", message)}
          />
        </div>
      ) : null}
      <ToastViewport toasts={toast.toasts} onDismiss={toast.dismissToast} />
      {taskContextMenu ? (
        <TaskContextMenu
          task={taskContextMenu.task}
          x={taskContextMenu.x}
          y={taskContextMenu.y}
          onMove={(task, date) => void tasks.handleMoveTaskToDate(task, date)}
          onDelete={(task) => void tasks.handleDeleteTask(task)}
          onClose={closeTaskContextMenu}
        />
      ) : null}
    </div>
  );
}
