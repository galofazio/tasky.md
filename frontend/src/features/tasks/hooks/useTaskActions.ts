import type { Dispatch, SetStateAction } from "react";
import { tasksApi } from "../api/tasksApi";
import type { InlineTaskDraft, Task, TaskInput, TaskPriority, TaskStatus } from "../types/task.types";
import { calculateNextOccurrenceDate } from "../utils/recurrence";
import { validateTaskInput } from "../utils/taskValidation";
import { feedbackMessages } from "../../../shared/feedback/messages";
import type { Notify } from "../../../shared/ui/Toast/toast.types";

type UseTaskActionsOptions = {
  selectedTask: Task | null;
  setSelectedTask: Dispatch<SetStateAction<Task | null>>;
  setInlineCreateDate: Dispatch<SetStateAction<string | null>>;
  closeTaskModal: () => void;
  refreshAfterTaskMutation: (previousDate: string, nextDate?: string) => Promise<void>;
  notify: Notify;
};

export function useTaskActions({
  selectedTask,
  setSelectedTask,
  setInlineCreateDate,
  closeTaskModal,
  refreshAfterTaskMutation,
  notify
}: UseTaskActionsOptions) {
  async function runTaskAction(action: () => Promise<void>, successMessage: string): Promise<boolean> {
    try {
      await action();
      notify("success", successMessage);
      return true;
    } catch {
      notify("error", feedbackMessages.requestFailed);
      return false;
    }
  }

  async function handleCreateTask(payload: TaskInput): Promise<void> {
    const validationError = validateTaskInput(payload);
    if (validationError) {
      notify("error", validationError);
      return;
    }
    await runTaskAction(async () => {
      await tasksApi.createTask(payload);
      setInlineCreateDate(null);
      await refreshAfterTaskMutation(payload.date);
    }, feedbackMessages.taskCreated);
  }

  async function handleDeleteTask(task: Task): Promise<void> {
    await runTaskAction(async () => {
      await tasksApi.deleteTask(task.id);
      closeTaskModal();
      await refreshAfterTaskMutation(task.date);
    }, feedbackMessages.taskDeleted);
  }

  async function handleCompleteTask(task: Task): Promise<void> {
    const nextRecurringDate = calculateNextOccurrenceDate(task.date, task.recurrence);
    await runTaskAction(async () => {
      await tasksApi.completeTask(task.id);
      closeTaskModal();
      await refreshAfterTaskMutation(task.date, nextRecurringDate);
    }, feedbackMessages.taskCompleted);
  }

  async function handleReopenTask(task: Task): Promise<void> {
    await runTaskAction(async () => {
      await tasksApi.reopenTask(task.id);
      closeTaskModal();
      await refreshAfterTaskMutation(task.date);
    }, feedbackMessages.taskReopened);
  }

  async function handleToggleTask(task: Task): Promise<void> {
    if (task.status === "pending") {
      await runTaskAction(async () => {
        await tasksApi.updateTask(task.id, {
          date: task.date,
          title: task.title,
          status: "inprogress",
          priority: task.priority,
          order: task.order,
          time: task.time,
          description: task.description,
          recurrence: task.recurrence,
          location: task.location,
          tag: task.tag,
          notePath: task.notePath
        });
        await refreshAfterTaskMutation(task.date, task.date);
      }, feedbackMessages.taskUpdated);
      return;
    }

    if (task.status === "inprogress") {
      await handleCompleteTask(task);
      return;
    }

    await handleReopenTask(task);
  }

  async function handleMoveTaskToDate(task: Task, targetDate: string, targetOrder?: number): Promise<void> {
    if (task.status === "completed") {
      return;
    }

    const desiredOrder = targetOrder ?? task.order ?? 1;
    if (task.date === targetDate && (task.order ?? 1) === desiredOrder) {
      return;
    }

    const validationError = validateTaskInput({ date: targetDate, title: task.title });
    if (validationError) {
      notify("error", validationError);
      return;
    }
    await runTaskAction(async () => {
      await tasksApi.updateTask(task.id, {
        date: targetDate,
        title: task.title,
        order: desiredOrder,
        priority: task.priority,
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
    }, feedbackMessages.taskMoved);
  }

  async function handleCreateInlineTask(date: string, draft: InlineTaskDraft): Promise<void> {
    await handleCreateTask({
      date,
      title: draft.title.trim(),
      priority: draft.priority,
      tag: draft.tag
    });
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
      priority: TaskPriority;
    },
    options?: { closeAfterSave?: boolean }
  ): Promise<void> {
    const closeAfterSave = options?.closeAfterSave ?? true;
    const originalTitle = task.title.trim();
    const originalDescription = (task.description ?? "").trim();
    const originalTime = (task.time ?? "").trim();
    const originalTag = (task.tag ?? "").trim();
    const originalRecurrence = (task.recurrence ?? "").trim();
    const nextTitle = updates.title.trim() || originalTitle;
    const nextDescription = updates.description.trim();
    const nextDate = updates.date;
    const nextTime = updates.time?.trim() || undefined;
    const nextTag = updates.tag?.trim() || undefined;
    const nextRecurrence = updates.recurrence?.trim() || undefined;
    const descriptionValue = nextDescription || undefined;
    let nextRecurringDateAfterCompletion: string | undefined;
    const fieldsChanged =
      originalTitle !== nextTitle ||
      originalDescription !== nextDescription ||
      task.date !== nextDate ||
      originalTime !== (nextTime ?? "") ||
      originalTag !== (nextTag ?? "") ||
      originalRecurrence !== (nextRecurrence ?? "");
    const priorityChanged = (task.priority ?? "medium") !== updates.priority;
    const statusChanged = task.status !== updates.status;
    const desiredPendingStatus: TaskStatus = updates.status === "inprogress" ? "inprogress" : "pending";
    const validationError = validateTaskInput({
      date: nextDate,
      title: nextTitle,
      time: nextTime,
      recurrence: nextRecurrence
    });
    if (validationError) {
      notify("error", validationError);
      return;
    }
    if (!fieldsChanged && !statusChanged && !priorityChanged) {
      if (closeAfterSave) {
        closeTaskModal();
      }
      return;
    }

    await runTaskAction(async () => {
      if (task.status === "completed") {
        if (updates.status === "completed") {
          await tasksApi.updateCompletedTask(task.id, {
            date: nextDate,
            title: nextTitle,
            status: "completed",
            priority: updates.priority,
            order: task.order,
            time: nextTime,
            description: descriptionValue,
            recurrence: nextRecurrence,
            location: task.location,
            tag: nextTag,
            notePath: task.notePath
          });
        } else {
          await tasksApi.reopenTask(task.id);
          if (fieldsChanged || priorityChanged || updates.status === "inprogress") {
            await tasksApi.updateTask(task.id, {
              date: nextDate,
              title: nextTitle,
              status: desiredPendingStatus,
              priority: updates.priority,
              order: task.order,
              time: nextTime,
              description: descriptionValue,
              recurrence: nextRecurrence,
              location: task.location,
              tag: nextTag,
              notePath: task.notePath
            });
          }
        }
      } else if (updates.status === "completed") {
        if (fieldsChanged || priorityChanged) {
          await tasksApi.updateTask(task.id, {
            date: nextDate,
            title: nextTitle,
            status: task.status,
            priority: updates.priority,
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
        await tasksApi.completeTask(task.id);
      } else if (fieldsChanged || statusChanged || priorityChanged) {
        await tasksApi.updateTask(task.id, {
          date: nextDate,
          title: nextTitle,
          status: desiredPendingStatus,
          priority: updates.priority,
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
        closeTaskModal();
      } else {
        setSelectedTask((current) =>
          current?.id === task.id
            ? {
                ...current,
                title: nextTitle,
                description: descriptionValue,
                date: nextDate,
                time: nextTime,
                tag: nextTag,
                recurrence: nextRecurrence,
                status: updates.status,
                priority: updates.priority
              }
            : current
        );
      }

      await refreshAfterTaskMutation(task.date, nextRecurringDateAfterCompletion ?? nextDate);
    }, task.status !== "completed" && updates.status === "completed" ? feedbackMessages.taskCompleted : feedbackMessages.taskUpdated);
  }

  return {
    handleDeleteTask,
    handleToggleTask,
    handleMoveTaskToDate,
    handleCreateInlineTask,
    handleSaveFromTaskModal
  };
}
