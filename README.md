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

### Assistant (OpenAI API)

Configure backend environment variables:

```bash
PORT=3001
VAULT_ROOT=/absolute/path/to/your/vault
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-4o-mini
USER_TIMEZONE=America/Argentina/Buenos_Aires
ASSISTANT_MAX_STEPS=8
ASSISTANT_TEMPERATURE=0
ASSISTANT_MAX_TOKENS=320
```

Notes:
- `VAULT_ROOT` is the vault scope used by assistant filesystem tools.
- `OPENAI_API_KEY` is required and must stay in the backend only.
- `OPENAI_MODEL` defaults to `gpt-4o-mini`.
- `USER_TIMEZONE` controls temporal phrase resolution. Default is `America/Argentina/Buenos_Aires`.
- Schedule/date lookup remains deterministic and local: the backend resolves dates and filters vault tasks before asking the model for the final natural-language response.
- Generic file edits use hash-checked safe writes (`read_file` -> `fileHash` -> `write_file.expectedHash`) with `.bak` backups and destructive-overwrite protection.
- Task mutations (`create/update/delete/complete`) do not use raw file rewrites. They go through a deterministic validated backend pipeline (`mutate_tasks`) to prevent accidental unrelated task loss.
- Assistant chat history is persisted in `VAULT_ROOT/assistant/<chatId>.md` and reused as conversation context for that chat before wider vault retrieval.
  - New chats use descriptive file names generated from the first user message (for example `20260311-plan-week-a1b2c3d4.md`).

Assistant endpoint:
- `POST /api/assistant/chat` with `{ "message": "...", "chatId": "optional_existing_chat_id" }`
- Response: `{ "chatId": "...", "chatTitle": "...", "reply": "...", "resolvedDates": [...], "durationMs": number }`
- `GET /api/assistant/chats` returns chat summaries for history sidebar.
- `GET /api/assistant/chats/:chatId` returns full message history for a selected chat.
- `resolvedDates` includes explicit date mappings used by the assistant (for example `wednesday -> 2026-03-11`).

Temporal behavior:
- Relative phrases are resolved before retrieval (`today`, `tomorrow`, `Wednesday`, `next week`, `this weekend`).
- The backend then searches/parses vault files locally using resolved ISO date terms (for example `date=2026-03-11`) and sends only relevant evidence to the model.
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
