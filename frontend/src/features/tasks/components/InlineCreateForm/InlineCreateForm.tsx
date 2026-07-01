import { useMemo, useState, type KeyboardEvent, type RefObject } from "react";
import type { InlineTaskDraft, TaskPriority } from "../../types/task.types";
import {
  findActiveTagToken,
  getMatchingTags,
  hasTagToken,
  prepareInlineTask,
  type InlineCreateTag
} from "./inlineCreate";
import "./InlineCreateForm.css";

type InlineCreateFormProps = {
  date: string;
  title: string;
  tags: InlineCreateTag[];
  variant: "week" | "calendar";
  formRef: RefObject<HTMLFormElement | null>;
  onTitleChange: (title: string) => void;
  onCancel: () => void;
  onSubmit: (date: string, draft: InlineTaskDraft) => void;
};

export function InlineCreateForm({
  date,
  title,
  tags,
  variant,
  formRef,
  onTitleChange,
  onCancel,
  onSubmit
}: InlineCreateFormProps) {
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [highlightedTagIndex, setHighlightedTagIndex] = useState(0);
  const [tagMenuOpen, setTagMenuOpen] = useState(false);
  const [selectedTag, setSelectedTag] = useState<InlineCreateTag>();
  const activeTagToken = useMemo(() => findActiveTagToken(title), [title]);
  const matchingTags = useMemo(
    () => activeTagToken ? getMatchingTags(tags, activeTagToken.query) : [],
    [activeTagToken, tags]
  );

  function selectTag(tag: InlineCreateTag) {
    if (!activeTagToken) {
      return;
    }
    onTitleChange(`${title.slice(0, activeTagToken.start)}#${tag.title} `);
    setSelectedTag(tag);
    setTagMenuOpen(false);
  }

  function cyclePriority() {
    setPriority((current) => current === "low" ? "medium" : current === "medium" ? "high" : "low");
  }

  function handleDraftInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (tagMenuOpen) {
      if (matchingTags.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        event.preventDefault();
        const direction = event.key === "ArrowDown" ? 1 : -1;
        setHighlightedTagIndex((current) => (current + direction + matchingTags.length) % matchingTags.length);
        return;
      }

      if (event.key === "Tab" || event.key === "Enter") {
        event.preventDefault();
        const highlightedTag = matchingTags[highlightedTagIndex];
        if (highlightedTag) {
          selectTag(highlightedTag);
        }
        return;
      }
    }

    if (event.key === "Escape") {
      if (tagMenuOpen) {
        event.preventDefault();
        setTagMenuOpen(false);
      } else {
        onCancel();
      }
    }
  }

  const isCalendar = variant === "calendar";

  return (
    <form
      ref={formRef}
      className={`${isCalendar ? "task-compact-item calendar-inline-create-card" : "task-card inline-create-card"} inline-create-form`}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(date, prepareInlineTask(title, priority, tags));
      }}
    >
      <div className="inline-create-row">
        <button
          type="button"
          className="inline-create-priority"
          onClick={cyclePriority}
          aria-label={`Priority: ${priority}. Click to change.`}
        >
          <span className={`priority-icon priority-${priority}`} aria-hidden="true" />
        </button>
        <input
          className={isCalendar ? "calendar-inline-create-input" : "inline-create-input"}
          value={title}
          onChange={(event) => {
            const nextTitle = event.target.value;
            const nextActiveTagToken = findActiveTagToken(nextTitle);
            const nextSelectedTag = selectedTag && hasTagToken(nextTitle, selectedTag) ? selectedTag : undefined;
            const activeTokenIsSelectedTag = Boolean(nextSelectedTag && nextActiveTagToken
              && nextTitle.slice(nextActiveTagToken.start).toLowerCase().startsWith(`#${nextSelectedTag.title.trim().toLowerCase()}`));
            onTitleChange(nextTitle);
            setSelectedTag(nextSelectedTag);
            setHighlightedTagIndex(0);
            setTagMenuOpen(Boolean(nextActiveTagToken) && !activeTokenIsSelectedTag);
          }}
          onKeyDown={handleDraftInputKeyDown}
          placeholder={isCalendar ? "Task title..." : "New task title..."}
          aria-autocomplete="list"
          aria-expanded={tagMenuOpen}
          autoFocus
        />
      </div>
      {tagMenuOpen ? (
        <div className="inline-create-tag-menu" role="listbox" aria-label="Available tags">
          {matchingTags.length ? matchingTags.map((tag, index) => (
            <button
              key={tag.title}
              type="button"
              role="option"
              aria-selected={index === highlightedTagIndex}
              className={index === highlightedTagIndex ? "is-highlighted" : ""}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setHighlightedTagIndex(index)}
              onClick={() => selectTag(tag)}
            >
              <span className="inline-create-tag-color" style={{ background: tag.hex }} aria-hidden="true" />
              {tag.title}
            </button>
          )) : <span className="inline-create-tag-empty">No matching tags</span>}
        </div>
      ) : null}
    </form>
  );
}
