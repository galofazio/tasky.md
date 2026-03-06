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
