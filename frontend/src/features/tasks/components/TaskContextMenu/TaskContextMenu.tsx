import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Task } from "../../types/task.types";
import "./TaskContextMenu.css";

type TaskContextMenuProps = {
  task: Task;
  x: number;
  y: number;
  onMove: (task: Task, date: string) => void;
  onDelete: (task: Task) => void;
  onClose: () => void;
};

const viewportMargin = 8;

function toLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateAfter(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toLocalDate(date);
}

function daysAfter(dateString: string, days: number): string {
  const date = new Date(`${dateString}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toLocalDate(date);
}

export function TaskContextMenu({ task, x, y, onMove, onDelete, onClose }: TaskContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState({ left: x, top: y });
  const canMove = task.status !== "completed";

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;

    const bounds = menu.getBoundingClientRect();
    setPosition({
      left: Math.max(viewportMargin, Math.min(x, window.innerWidth - bounds.width - viewportMargin)),
      top: Math.max(viewportMargin, Math.min(y, window.innerHeight - bounds.height - viewportMargin))
    });
    menu.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }, [x, y]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) onClose();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const close = () => onClose();

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [onClose]);

  const move = (date: string) => {
    onClose();
    onMove(task, date);
  };

  return (
    <div
      ref={menuRef}
      className="task-context-menu"
      role="menu"
      aria-label={`Actions for ${task.title}`}
      style={position}
      onContextMenu={(event) => event.preventDefault()}
    >
      <button type="button" role="menuitem" disabled={!canMove} onClick={() => move(dateAfter(0))}>
        <span aria-hidden="true">›</span> Today
      </button>
      <button type="button" role="menuitem" disabled={!canMove} onClick={() => move(dateAfter(1))}>
        <span aria-hidden="true">›</span> Tomorrow
      </button>
      <button type="button" role="menuitem" disabled={!canMove} onClick={() => move(daysAfter(task.date, 1))}>
        <span aria-hidden="true">›</span> Next day
      </button>
      <button type="button" role="menuitem" disabled={!canMove} onClick={() => move(daysAfter(task.date, 7))}>
        <span aria-hidden="true">›</span> One week
      </button>
      <div className="task-context-menu-separator" role="separator" />
      <button
        type="button"
        role="menuitem"
        className="task-context-menu-delete"
        onClick={() => {
          onClose();
          onDelete(task);
        }}
      >
        Delete
      </button>
    </div>
  );
}
