import type { MouseEvent } from "react";
import type { TaskStatus } from "../../types/task.types";
import "./StatusCheckbox.css";

type StatusCheckboxProps = {
  status: TaskStatus;
  label: string;
  onCycleStatus: () => void;
};

export function StatusCheckbox({ status, label, onCycleStatus }: StatusCheckboxProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    onCycleStatus();
  }

  return (
    <button
      type="button"
      className={`status-checkbox ${status}`}
      onClick={handleClick}
      aria-label={label}
      aria-pressed={status !== "pending"}
    />
  );
}
