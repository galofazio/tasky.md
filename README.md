# Tasky v1

Local-first task manager with a React frontend and a Node.js + TypeScript backend. Tasks are stored as plain Markdown lines inside an Obsidian-style vault.

## Structure

- `frontend/`: React + TypeScript UI
- `backend/`: Express + TypeScript API and all business logic
- `vault/`: sample local vault with `tasks.md`, `completedTasks.md`, and `settings.md`

## Requirements

- Node.js 20+

## Setup

### Backend

```bash
cd backend
npm install
npm run dev
```

The backend runs on `http://localhost:3001`.

By default it reads `../vault/settings.md`. You can override that by setting `TASKY_SETTINGS_FILE`.

### Local Assistant (LM Studio)

1. Start LM Studio's local server with an OpenAI-compatible endpoint.
2. Load your model and ensure the base URL is `http://localhost:1234/v1`.
3. Configure backend environment variables:

```bash
PORT=3001
VAULT_ROOT=/absolute/path/to/your/vault
LM_STUDIO_BASE_URL=http://localhost:1234/v1
LM_STUDIO_MODEL=ministral-3-14b-instruct-2512
LM_STUDIO_API_KEY=lm-studio
ASSISTANT_TIMEZONE=America/Argentina/Buenos_Aires
ASSISTANT_MAX_STEPS=8
ASSISTANT_TEMPERATURE=0.1
ASSISTANT_MAX_TOKENS=700
```

Notes:
- `VAULT_ROOT` is the vault scope used by assistant filesystem tools.
- `LM_STUDIO_MODEL` is configurable at runtime; default is `ministral-3-14b-instruct-2512` for faster local execution.
- If your LM Studio model id differs, set `LM_STUDIO_MODEL` to the exact loaded id without code changes.
- If the configured model id is unavailable, backend now auto-selects a compatible local model from LM Studio's `/models` list.
- `ASSISTANT_TIMEZONE` controls temporal phrase resolution. Default is `America/Argentina/Buenos_Aires`.
- If `LM_STUDIO_API_KEY` is not set, backend defaults to `lm-studio`.

Assistant endpoint:
- `POST /api/assistant/chat` with `{ "message": "..." }`
- Response: `{ "reply": "...", "resolvedDates": [...] }`
- `resolvedDates` includes explicit date mappings used by the assistant (for example `wednesday -> 2026-03-11`).

Temporal behavior:
- Relative phrases are resolved before retrieval (`today`, `tomorrow`, `Wednesday`, `next week`, `this weekend`).
- The assistant then searches vault files using resolved ISO date terms (for example `date=2026-03-11`) and answers from file evidence.
- Schedule answers should include resolved absolute date(s). If ambiguous, the assistant should say so explicitly.

Example prompts:
- `What do I have on Wednesday?`
- `What tasks do I have tomorrow?`
- `Find my tasks file and add a task for Friday at 18:00 called Jiu-jitsu.`
- `Summarize what I have due this week from my vault files.`

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on `http://localhost:5173` and calls the backend at `http://localhost:3001/api`.

## Markdown format

Pending tasks in `tasks.md`:

```md
- [ ] date=2026-03-06 | title=Pay rent | time=10:00 | description=Transfer via bank app | recurrence=monthly | location=Home | tag=finance | notePath=Areas/Finance/Rent.md | id=task_001
```

Completed tasks in `completedTasks.md`:

```md
- [x] date=2026-03-06 | title=Pay rent | time=10:00 | description=Transfer via bank app | recurrence=monthly | location=Home | tag=finance | notePath=Areas/Finance/Rent.md | id=task_001 | completedAt=2026-03-06T10:32:00
```

## API

- `GET /api/tasks`
- `GET /api/tasks/week`
- `GET /api/tasks/month?year=2026&month=3`
- `POST /api/tasks`
- `PUT /api/tasks/:id`
- `DELETE /api/tasks/:id`
- `POST /api/tasks/:id/complete`
- `POST /api/tasks/:id/reopen`
- `GET /api/settings`
- `PUT /api/settings`
- `POST /api/assistant/chat`
