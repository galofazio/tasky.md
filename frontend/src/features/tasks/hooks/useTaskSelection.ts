import { useState } from "react";
import type { Task } from "../types/task.types";

export function useTaskSelection() {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [selectedTaskAnchorRect, setSelectedTaskAnchorRect] = useState<DOMRect | null>(null);

  function openTaskModal(task: Task, anchorRect: DOMRect): void {
    setSelectedTask(task);
    setSelectedTaskAnchorRect(anchorRect);
  }

  function closeTaskModal(): void {
    setSelectedTask(null);
    setSelectedTaskAnchorRect(null);
  }

  return {
    selectedTask,
    selectedTaskAnchorRect,
    setSelectedTask,
    openTaskModal,
    closeTaskModal
  };
}
