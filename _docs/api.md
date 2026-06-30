# API

## Base URLs

Local development:

```text
http://localhost:3001
```

Docker Compose exposes the same backend URL.

## Swagger

- Interactive UI: `http://localhost:3001/api-docs`
- OpenAPI JSON: `http://localhost:3001/api-docs.json`

The source specification is `backend/src/shared/docs/openapi.ts`. Update it whenever a public endpoint or payload changes.

## Error Shape

Errors use a consistent JSON object:

```json
{
  "error": "Invalid date"
}
```

Validation errors return `400`. Missing tasks or chats return `404`. Unexpected failures return `500` with the generic message `Internal server error`; internal details are not exposed.

## Task Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/tasks` | Search, filter, and sort all tasks |
| GET | `/api/tasks/week` | Overdue tasks and next seven dates |
| GET | `/api/tasks/overdue` | Overdue pending tasks |
| GET | `/api/tasks/day?date=YYYY-MM-DD` | Tasks for one date |
| GET | `/api/tasks/month?year=2026&month=6` | Pending tasks for one month |
| POST | `/api/tasks` | Create a pending task |
| PUT | `/api/tasks/:id` | Update a pending task |
| PUT | `/api/tasks/:id/completed` | Update a completed task without changing its completion time |
| DELETE | `/api/tasks/:id` | Permanently remove a pending task |
| POST | `/api/tasks/:id/complete` | Move a task to completed storage |
| POST | `/api/tasks/:id/reopen` | Move a completed task back to pending |

Task input:

```json
{
  "date": "2026-06-15",
  "title": "Review documentation",
  "status": "pending",
  "priority": "high",
  "time": "10:00",
  "description": "Check API examples",
  "recurrence": "weekly(1,MO)",
  "location": "Home",
  "tag": "Work",
  "notePath": "Areas/Work/Tasky.md"
}
```

Supported states are `pending`, `inprogress`, and `completed`. These names are retained for compatibility.
Priorities are `low`, `medium`, and `high`; a missing priority is treated as `medium`.

Completed tasks remain stored indefinitely. The API exposes completions from before the current local day as the
derived effective status `archived`; their persisted status remains `completed`.

`GET /api/tasks` accepts repeatable `status`, `priority`, and `tag` parameters plus `q`, `date`, `year`, `month`,
`dateFrom`, `dateTo`, `sort=date|priority|status`, and `direction=asc|desc`. Filters across categories use AND;
multiple values in one category use OR. `date` is mutually exclusive with year/month/range, and month requires year.

Dates must be real calendar dates in `YYYY-MM-DD` format. Times use 24-hour `HH:mm` format. Required text is trimmed and whitespace-only values are rejected.

Successful task mutations append an event to the vault's `audit.jsonl`; this does not change the API response contract.

## Settings Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/settings` | Read vault, theme, and tags |
| PUT | `/api/settings` | Update settings and propagate positional tag renames |

When `TASKY_VAULT_PATH` is set, the runtime vault path overrides the path stored in settings. Docker uses this behavior.

## Assistant Endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/assistant/chat` | Send a message and persist the exchange |
| GET | `/api/assistant/chats` | List chat summaries |
| GET | `/api/assistant/chats/:chatId` | Read one chat history |

Example request:

```json
{
  "message": "What do I have next Tuesday?",
  "chatId": "optional-existing-chat-id"
}
```

The response includes the resolved absolute dates, model reply, mutation flag, and duration.

## Health

`GET /health` returns backend readiness and the active settings file path.
