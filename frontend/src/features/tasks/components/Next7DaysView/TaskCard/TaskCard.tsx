import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent } from "react";
import type { Task } from "../../../types/task.types";
import { StatusCheckbox } from "../../StatusCheckbox/StatusCheckbox";
import "./TaskCard.css";

type TaskCardProps = {
  task: Task;
  compact?: boolean;
  disabled?: boolean;
  selected?: boolean;
  tagColor?: string;
  onClick: (task: Task, anchorRect: DOMRect) => void;
  onToggle: (task: Task) => void;
  onDragStart?: (task: Task) => void;
  onDragEnd?: () => void;
  onDropOnTask?: (task: Task, position: "before" | "after") => void;
};

export function TaskCard({
  task,
  compact = false,
  disabled = false,
  selected = false,
  tagColor,
  onClick,
  onToggle,
  onDragStart,
  onDragEnd,
  onDropOnTask
}: TaskCardProps) {
  const metaParts = [task.tag, task.time, task.location].filter(Boolean);
  const priority = task.priority ?? "medium";
  const priorityAccent = task.priority === "high" ? "#b8b8b8" : task.priority === "low" ? "#666666" : "#8e8e8e";
  const isMovableTask = !disabled && task.status !== "completed";
  const [isDragOver, setIsDragOver] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dropPosition, setDropPosition] = useState<"before" | "after" | null>(null);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    const resetDragState = () => {
      dragDepthRef.current = 0;
      setIsDragOver(false);
      setDropPosition(null);
      setIsDragging(false);
    };
    document.addEventListener("dragend", resetDragState, true);
    document.addEventListener("drop", resetDragState, true);
    return () => {
      document.removeEventListener("dragend", resetDragState, true);
      document.removeEventListener("drop", resetDragState, true);
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onClick(task, event.currentTarget.getBoundingClientRect());
    }
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (!onDropOnTask || !isMovableTask) {
      return;
    }
    event.preventDefault();
    setIsDragOver(true);
    const bounds = event.currentTarget.getBoundingClientRect();
    const nextDropPosition = event.clientY <= bounds.top + bounds.height / 2 ? "before" : "after";
    setDropPosition(nextDropPosition);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    const nextTarget = event.relatedTarget;
    if (dragDepthRef.current > 0 || (nextTarget instanceof Node && event.currentTarget.contains(nextTarget))) {
      return;
    }
    setIsDragOver(false);
    setDropPosition(null);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    if (!onDropOnTask || !isMovableTask) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    const nextDropPosition = dropPosition ?? "before";
    setIsDragOver(false);
    setDropPosition(null);
    onDropOnTask(task, nextDropPosition);
  }

  function handleDragEnter() {
    dragDepthRef.current += 1;
    setIsDragOver(true);
  }

  function handleDragEnd() {
    dragDepthRef.current = 0;
    setIsDragOver(false);
    setDropPosition(null);
    setIsDragging(false);
    onDragEnd?.();
  }

  function handleDragStart() {
    setIsDragging(true);
    onDragStart?.(task);
  }

  function getNextStatusLabel(): string {
    if (task.status === "pending") {
      return "in progress";
    }

    if (task.status === "inprogress") {
      return "completed";
    }

    return "pending";
  }

  return (
    <div
      className={`task-card ${compact ? "compact" : ""} ${disabled ? "disabled-task" : ""} ${selected ? "selected-task" : ""} ${isDragging ? "dragging-task" : ""} ${isDragOver ? "drop-target-active" : ""} ${dropPosition === "before" ? "drop-before" : ""} ${dropPosition === "after" ? "drop-after" : ""}`}
      style={{ "--task-accent": tagColor || priorityAccent } as CSSProperties}
      data-task-open-target="true"
      data-task-id={task.id}
      onClick={(event) => onClick(task, new DOMRect(event.clientX, event.clientY, 0, 0))}
      onKeyDown={handleKeyDown}
      draggable={isMovableTask}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      role="button"
      tabIndex={0}
    >
      <div className="task-card-layout">
        <StatusCheckbox
          status={task.status}
          onCycleStatus={() => onToggle(task)}
          label={`Change ${task.title} status to ${getNextStatusLabel()}`}
        />
        <strong className="task-card-title">{task.title}</strong>
        <span className={`priority-icon priority-${priority} task-card-priority-icon`} role="img" aria-label={`${priority} priority`} />
        <div className="task-card-meta-text">{metaParts.join(" | ")}</div>
      </div>
    </div>
  );
}
