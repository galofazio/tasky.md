# Vault Format

## Source Of Truth

Tasky stores user data in plain Markdown. The application parses recognized task lines and ignores unrelated lines. Existing formatting should be preserved whenever possible.

## Files

- `tasks.md`: pending and in-progress tasks.
- `completedTasks.md`: completed tasks.
- `settings.md`: vault path, color mode, and tags.
- `assistant/*.md`: persisted assistant chats.
- `audit.jsonl`: append-only task change history.
- `*.bak`: previous content created before an overwrite.

## Pending Task

```md
- [ ] date=2026-06-15 | status=pending | order=1 | title=Review docs | time=10:00 | tag=Work | id=task_001
```

## In-Progress Task

```md
- [ ] date=2026-06-15 | status=inprogress | order=1 | title=Review docs | id=task_001
```

## Completed Task

```md
- [x] date=2026-06-15 | status=completed | title=Review docs | id=task_001 | completedAt=2026-06-15T13:30:00.000Z
```

Required fields:

- `date`
- `title`
- `id`
- `status`, derived as `pending` when absent on an unchecked line

Optional fields:

- `order`
- `time`
- `description`
- `recurrence`
- `location`
- `tag`
- `notePath`
- `completedAt`

## Settings

```md
vaultPath: D:/Documents/Tasky/vault
colorMode: dark

tags:
- Work | #B8D8BD
- Personal | #F4C7AB
```

Tag renames are matched by array position and propagated to pending and completed tasks.

## Compatibility Rules

- The checkbox controls completed status when parsing.
- `tags=` is accepted as an input alias but serialization uses `tag=`.
- Unknown or malformed task lines are ignored.
- Deleting through the current API permanently removes a pending task.
- Reopening removes `completedAt` and returns the task to `pending`.

## Audit Log

Each successful task create, update, delete, complete, reopen, recurring-task creation, or propagated tag rename appends one JSON object per line to `audit.jsonl`.

```json
{"timestamp":"2026-06-15T13:30:00.000Z","action":"reopened","taskId":"task_001","before":{"status":"completed"},"after":{"status":"pending"}}
```

The log is informational and append-only. Task Markdown files remain the source of truth.
