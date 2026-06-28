import { useState } from "react";
import { AssistantPanel } from "../features/assistant";
import { SettingsModal, useSettingsWorkspace } from "../features/settings";
import { BrowseTasksView, CalendarView, Next7DaysView, TaskModal, useTaskWorkspace } from "../features/tasks";
import { Header } from "../shared/ui/Header/Header";
import { ToastViewport } from "../shared/ui/Toast/ToastViewport";
import { useToasts } from "../shared/ui/Toast/useToasts";
import "./App.css";

export default function App() {
  const [activeView, setActiveView] = useState<"week" | "calendar" | "browse" | "assistant">("week");
  const toast = useToasts();
  const tasks = useTaskWorkspace(toast.notify);
  const settings = useSettingsWorkspace(toast.notify);
  const error = tasks.error || settings.error || (activeView === "browse" ? tasks.browser.error : "");
  const loading = tasks.loading || settings.loading;

  return (
    <div className="app-shell">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        onOpenSettings={() => settings.setShowSettings(true)}
        currentYear={tasks.currentYear}
        currentMonth={tasks.currentMonth}
        onPreviousMonth={tasks.handlePreviousMonth}
        onNextMonth={tasks.handleNextMonth}
      />

      {error ? <div className="panel error-banner">{error}</div> : null}

      <main className="main-layout">
        <section className="content-column">
          {loading && activeView !== "assistant" ? (
            <div className="panel empty-state">Loading...</div>
          ) : null}

          {!loading && activeView === "week" ? (
            <Next7DaysView
              data={tasks.weekData}
              completedTasksByDate={tasks.weekCompletedByDate}
              getTagColor={settings.getTagColor}
              onSelectTask={tasks.openTaskModal}
              onToggleTask={(task) => void tasks.handleToggleTask(task)}
              onMoveTaskToDate={(task, date, order) => void tasks.handleMoveTaskToDate(task, date, order)}
              inlineCreateDate={tasks.inlineCreateDate}
              onCreateForDate={tasks.setInlineCreateDate}
              onCancelInlineCreate={() => tasks.setInlineCreateDate(null)}
              onSubmitInlineCreate={(date, title) => void tasks.handleCreateInlineTask(date, title)}
            />
          ) : null}

          {!loading && activeView === "calendar" ? (
            <CalendarView
              year={tasks.currentYear}
              month={tasks.currentMonth}
              tasksByDate={tasks.monthPendingByDate}
              getTagColor={settings.getTagColor}
              onSelectTask={tasks.openTaskModal}
              onMoveTaskToDate={(task, date, order) => void tasks.handleMoveTaskToDate(task, date, order)}
              inlineCreateDate={tasks.inlineCreateDate}
              onCreateForDate={tasks.setInlineCreateDate}
              onCancelInlineCreate={() => tasks.setInlineCreateDate(null)}
              onSubmitInlineCreate={(date, title) => void tasks.handleCreateInlineTask(date, title)}
            />
          ) : null}

          {activeView === "browse" ? (
            <BrowseTasksView
              data={tasks.browser.data}
              loading={tasks.browser.loading}
              query={tasks.browser.query}
              groupBy={tasks.browser.groupBy}
              tags={settings.settings.tags}
              onUpdateQuery={tasks.browser.updateQuery}
              onGroupByChange={tasks.browser.setGroupBy}
              onClear={tasks.browser.clearFilters}
              onSelectTask={tasks.openTaskModal}
            />
          ) : null}

          <section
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

      {tasks.selectedTask ? (
        <TaskModal
          key={tasks.selectedTask.id}
          task={tasks.selectedTask}
          tags={settings.settings.tags}
          anchorRect={tasks.selectedTaskAnchorRect}
          onCancel={tasks.closeTaskModal}
          onSave={(task, updates, options) => void tasks.handleSaveFromTaskModal(task, updates, options)}
          onDelete={(task) => void tasks.handleDeleteTask(task)}
          onValidationError={(message) => toast.notify("error", message)}
        />
      ) : null}

      {settings.showSettings ? (
        <SettingsModal
          settings={settings.settings}
          onClose={() => settings.setShowSettings(false)}
          onSubmit={settings.handleSaveSettings}
          onValidationError={(message) => toast.notify("error", message)}
          onNotice={(message) => toast.notify("warning", message)}
        />
      ) : null}
      <ToastViewport toasts={toast.toasts} onDismiss={toast.dismissToast} />
    </div>
  );
}
