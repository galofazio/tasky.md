# Tasky

Tasky is a local-first task manager implemented as a TypeScript modular monolith. It stores tasks as readable Markdown in a user-controlled vault and combines a React interface, an Express REST API, and an optional local AI assistant powered by LM Studio.

## Features

- Create, edit, order, complete, reopen, and delete tasks.
- Week, overdue, and calendar views.
- Recurring tasks and configurable tags.
- Plain-text Markdown persistence with `.bak` backups before overwrites.
- Append-only JSON Lines audit log for important task changes.
- Vault assistant with persisted chat history and generic filesystem tools.
- OpenAPI specification and interactive Swagger UI.

## Stack

- Frontend: React 19, TypeScript, Vite.
- Backend: Node.js 20, Express, TypeScript, Zod.
- Assistant: official `openai` package with LM Studio's OpenAI-compatible API.
- Persistence: Markdown files in a local vault.
- Testing: Vitest and Supertest.
- Runtime: Docker Compose, Nginx, Node.js.

## Quick Start With Docker

Requirements:

- Docker Desktop or Docker Engine with Compose.
- LM Studio only if the assistant will be used.

```bash
docker compose up --build
```

Open:

- Application: [http://localhost:5173](http://localhost:5173)
- Swagger UI: [http://localhost:3001/api-docs](http://localhost:3001/api-docs)
- Health check: [http://localhost:3001/health](http://localhost:3001/health)

The local `vault/` directory is mounted into the backend container. See [Docker documentation](_docs/docker.md) for LM Studio and volume details.

## Local Development

Requirements:

- Node.js 20+
- npm
- LM Studio listening on `http://localhost:1234/v1` for assistant requests

Backend:

```bash
cd backend
npm install
Copy-Item .env.example .env
npm run dev
```

Frontend, in another terminal:

```bash
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

The frontend runs at `http://localhost:5173` and proxies API requests to `http://localhost:3001`.

## Tests And Builds

```bash
cd backend
npm test
npm run build
```

```bash
cd frontend
npm test
npm run build
```

## Documentation

- [Architecture](_docs/architecture.md)
- [API and Swagger](_docs/api.md)
- [Docker workflow](_docs/docker.md)
- [Development guide](_docs/development.md)
- [Vault data format](_docs/vault-format.md)
- [Assistant design](_docs/assistant.md)

## Repository Layout

```text
backend/       Express modular monolith: tasks, settings, assistant, shared
frontend/      React features: tasks, settings, assistant, shared
vault/         Example and default Markdown vault
_docs/         Technical documentation
compose.yaml   Full application runtime
```

Backend modules expose limited public APIs from `backend/src/modules/*/index.ts`. Frontend features are composed from `frontend/src/features/*`. See [Architecture](_docs/architecture.md) for dependency rules and extension guidance.

Tasky intentionally treats the vault as the source of truth. Existing task formatting and business behavior must be preserved when extending the project.
