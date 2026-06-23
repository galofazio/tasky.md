import type { KeyboardEvent, RefObject } from "react";

type InlineCreateFormProps = {
  date: string;
  title: string;
  formRef: RefObject<HTMLFormElement | null>;
  onTitleChange: (title: string) => void;
  onCancel: () => void;
  onSubmit: (date: string, title: string) => void;
};

export function InlineCreateForm({ date, title, formRef, onTitleChange, onCancel, onSubmit }: InlineCreateFormProps) {
  function handleDraftInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      onCancel();
    }
  }

  return (
    <form
      ref={formRef}
      className="task-card inline-create-card"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(date, title);
      }}
    >
      <input
        className="inline-create-input"
        value={title}
        onChange={(event) => onTitleChange(event.target.value)}
        onKeyDown={handleDraftInputKeyDown}
        placeholder="New task title..."
        autoFocus
      />
    </form>
  );
}
