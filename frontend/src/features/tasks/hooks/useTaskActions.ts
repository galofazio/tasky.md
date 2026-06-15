import type { Dispatch, SetStateAction } from "react";
import { tasksApi } from "../api/tasksApi";
import type { Task, TaskInput, TaskStatus } from "../types/task.types";
import { calculateNextOccurrenceDate } from "../utils/recurrence";

type UseTaskActionsOptions = {
  selectedTask: Task | null;
  setSelectedTask: Dispatch<SetStateAction<Task | null>>;
  setInlineCreateDate: Dispatch<SetStateAction<string | null>>;
  closeTaskModal: () => void;
  refreshAfterTaskMutation: (previousDate: string, nextDate?: string) => Promise<void>;
};

export function useTaskActions({
  selectedTask,
  setSelectedTask,
  setInlineCreateDate,
  closeTaskModal,
  refreshAfterTaskMutation
}: UseTaskActionsOptions) {
  async function handleCreateTask(payload: TaskInput): Promise<void> {
    await tasksApi.createTask(payload);
    setInlineCreateDate(null);
    await refreshAfterTaskMutation(payload.date);
  }

  async function handleDeleteTask(task: Task): Promise<void> {
    await tasksApi.deleteTask(task.id);
    closeTaskModal();
    await refreshAfterTaskMutation(task.date);
  }

  async function handleCompleteTask(task: Task): Promise<void> {
    const nextRecurringDate = calculateNextOccurrenceDate(task.date, task.recurrence);
    await tasksApi.completeTask(task.id);
    closeTaskModal();
    await refreshAfterTaskMutation(task.date, nextRecurringDate);
  }

  async function handleReopenTask(task: Task): Promise<void> {
    await tasksApi.reopenTask(task.id);
    closeTaskModal();
    await refreshAfterTaskMutation(task.date);
  }

  async function handleToggleTask(task: Task): Promise<void> {
    if (task.status === "pending") {
      await tasksApi.updateTask(task.id, {
        date: task.date,
        title: task.title,
        status: "inprogress",
        order: task.order,
        time: task.time,
        description: task.description,
        recurrence: task.recurrence,
        location: task.location,
        tag: task.tag,
        notePath: task.notePath
      });
      await refreshAfterTaskMutation(task.date, task.date);
      return;
    }

    if (task.status === "inprogress") {
      await handleCompleteTask(task);
      return;
    }

    await handleReopenTask(task);
  }

  async function handleMoveTaskToDate(task: Task, targetDate: string, targetOrder?: number): Promise<void> {
    if (task.status !== "pending") {
      return;
    }

    const desiredOrder = targetOrder ?? task.order ?? 1;
    if (task.date === targetDate && (task.order ?? 1) === desiredOrder) {
      return;
    }

    await tasksApi.updateTask(task.id, {
      date: targetDate,
      title: task.title,
      order: desiredOrder,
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
  }

  async function handleCreateInlineTask(date: string, title: string): Promise<void> {
    const trimmedTitle = title.trim();
    if (trimmedTitle) {
      await handleCreateTask({ date, title: trimmedTitle });
    }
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
    },
    options?: { closeAfterSave?: boolean }
  ): Promise<void> {
    const closeAfterSave = options?.closeAfterSave ?? true;
    const nextTitle = updates.title.trim() || task.title;
    const nextDescription = updates.description.trim();
    const nextDate = updates.date;
    const nextTime = updates.time;
    const nextTag = updates.tag;
    const nextRecurrence = updates.recurrence?.trim() || undefined;
    const descriptionValue = nextDescription || undefined;
    let nextRecurringDateAfterCompletion: string | undefined;
    const fieldsChanged =
      task.title !== nextTitle ||
      (task.description ?? "") !== nextDescription ||
      task.date !== nextDate ||
      (task.time ?? "") !== (nextTime ?? "") ||
      (task.tag ?? "") !== (nextTag ?? "") ||
      (task.recurrence ?? "") !== (nextRecurrence ?? "");
    const statusChanged = task.status !== updates.status;
    const desiredPendingStatus: TaskStatus = updates.status === "inprogress" ? "inprogress" : "pending";

    if (task.status === "completed") {
      if (updates.status === "completed" && !fieldsChanged) {
        if (closeAfterSave) {
          closeTaskModal();
        }
        return;
      }

      await tasksApi.reopenTask(task.id);
      if (fieldsChanged || updates.status !== "pending") {
        await tasksApi.updateTask(task.id, {
          date: nextDate,
          title: nextTitle,
          status: updates.status === "completed" ? "pending" : desiredPendingStatus,
          order: task.order,
          time: nextTime,
          description: descriptionValue,
          recurrence: nextRecurrence,
          location: task.location,
          tag: nextTag,
          notePath: task.notePath
        });
      }
      if (updates.status === "completed") {
        nextRecurringDateAfterCompletion = calculateNextOccurrenceDate(nextDate, nextRecurrence);
        await tasksApi.completeTask(task.id);
      }
    } else if (updates.status === "completed") {
      if (fieldsChanged) {
        await tasksApi.updateTask(task.id, {
          date: nextDate,
          title: nextTitle,
          status: task.status,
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
    } else if (fieldsChanged || statusChanged) {
      await tasksApi.updateTask(task.id, {
        date: nextDate,
        title: nextTitle,
        status: desiredPendingStatus,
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
        current
          ? {
              ...current,
              title: nextTitle,
              description: descriptionValue,
              date: nextDate,
              time: nextTime,
              tag: nextTag,
              recurrence: nextRecurrence,
              status: updates.status
            }
          : current
      );
    }

    await refreshAfterTaskMutation(task.date, nextRecurringDateAfterCompletion ?? nextDate);
  }

  return {
    handleDeleteTask,
    handleToggleTask,
    handleMoveTaskToDate,
    handleCreateInlineTask,
    handleSaveFromTaskModal
  };
}
