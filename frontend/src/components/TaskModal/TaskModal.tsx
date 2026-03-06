import type { Task } from "../../types";
import { ModalShell } from "../ModalShell/ModalShell";
import "./TaskModal.css";

type TaskModalProps = {
  task: Task;
  onClose: () => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onComplete: (task: Task) => void;
  onReopen: (task: Task) => void;
};

const detailFields: Array<{ label: string; key: keyof Task }> = [
  { label: "Date", key: "date" },
  { label: "Title", key: "title" },
  { label: "Time", key: "time" },
  { label: "Description", key: "description" },
  { label: "Recurrence", key: "recurrence" },
  { label: "Location", key: "location" },
  { label: "Tag", key: "tag" },
  { label: "Note Path", key: "notePath" },
  { label: "ID", key: "id" },
  { label: "Completed At", key: "completedAt" }
];

export function TaskModal({ task, onClose, onEdit, onDelete, onComplete, onReopen }: TaskModalProps) {
  return (
    <ModalShell title="Task Details" onClose={onClose}>
      <div className="task-detail-grid">
        {detailFields.map(({ label, key }) =>
          task[key] ? (
            <div key={key}>
              <span>{label}</span>
              <strong>{task[key]}</strong>
            </div>
          ) : null
        )}
      </div>
      <div className="modal-actions">
        {task.status === "pending" ? (
          <>
            <button className="secondary-button transparent-action-button" onClick={() => onEdit(task)}>
              Edit
            </button>
            <button className="secondary-button danger-button transparent-action-button" onClick={() => onDelete(task)}>
              Delete
            </button>
            <button className="primary-button" onClick={() => onComplete(task)}>
              Complete
            </button>
          </>
        ) : (
          <button className="primary-button" onClick={() => onReopen(task)}>
            Reopen
          </button>
        )}
      </div>
    </ModalShell>
  );
}
