import { useEffect, useState, type FormEvent } from "react";
import type { TagSetting, Task, TaskInput } from "../../types";
import { ModalShell } from "../ModalShell/ModalShell";
import "./TaskFormModal.css";

type TaskFormModalProps = {
  task?: Task | null;
  tags: TagSetting[];
  initialDate?: string;
  onClose: () => void;
  onSubmit: (task: TaskInput) => Promise<void>;
};

const emptyForm: TaskInput = {
  date: "",
  title: "",
  time: "",
  description: "",
  recurrence: "",
  location: "",
  tag: "",
  notePath: ""
};

export function TaskFormModal({ task, tags, initialDate, onClose, onSubmit }: TaskFormModalProps) {
  const [form, setForm] = useState<TaskInput>(emptyForm);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setForm({
      date: task?.date ?? initialDate ?? "",
      title: task?.title ?? "",
      time: task?.time ?? "",
      description: task?.description ?? "",
      recurrence: task?.recurrence ?? "",
      location: task?.location ?? "",
      tag: task?.tag ?? "",
      notePath: task?.notePath ?? ""
    });
  }, [initialDate, task]);

  function updateField<K extends keyof TaskInput>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const payload = Object.fromEntries(
        Object.entries(form).filter(([, value]) => typeof value === "string" && value.trim())
      ) as TaskInput;
      await onSubmit(payload);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalShell title={task ? "Edit Task" : "New Task"} onClose={onClose}>
      <form className="task-form" onSubmit={handleSubmit}>
        <label>
          <span>Date</span>
          <input type="date" value={form.date} onChange={(event) => updateField("date", event.target.value)} required />
        </label>
        <label>
          <span>Title</span>
          <input value={form.title} onChange={(event) => updateField("title", event.target.value)} required />
        </label>
        <label>
          <span>Time</span>
          <input type="time" value={form.time} onChange={(event) => updateField("time", event.target.value)} />
        </label>
        <label>
          <span>Description</span>
          <textarea value={form.description} onChange={(event) => updateField("description", event.target.value)} rows={3} />
        </label>
        <label>
          <span>Recurrence</span>
          <input value={form.recurrence} onChange={(event) => updateField("recurrence", event.target.value)} />
        </label>
        <label>
          <span>Location</span>
          <input value={form.location} onChange={(event) => updateField("location", event.target.value)} />
        </label>
        <label>
          <span>Tag</span>
          <input list="tag-options" value={form.tag} onChange={(event) => updateField("tag", event.target.value)} />
          <datalist id="tag-options">
            {tags.map((tag) => (
              <option key={tag.title} value={tag.title} />
            ))}
          </datalist>
        </label>
        <label>
          <span>Note Path</span>
          <input value={form.notePath} onChange={(event) => updateField("notePath", event.target.value)} />
        </label>
        <div className="modal-actions">
          <button type="button" className="secondary-button transparent-action-button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-button" disabled={submitting}>
            {submitting ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
