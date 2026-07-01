# Tasky

Tasky is a local-first task manager implemented as a TypeScript modular monolith. It stores tasks as readable Markdown in a user-controlled vault and combines a React interface, an Express REST API, and an optional AI assistant that defaults to LM Studio.

## Features

- Create, edit, order, complete, reopen, and delete tasks.
- Week, overdue, calendar, searchable browse, and derived archived views.
- Combinable status, priority, tag, and date filters with URL persistence and grouping.
- Recurring tasks and configurable tags.
- Plain-text Markdown persistence with `.bak` backups before overwrites.
- Append-only JSON Lines audit log for important task changes.
- Vault assistant with persisted chat history, provider selection, and safe generic filesystem tools.
- OpenAPI specification and interactive Swagger UI.

## Stack

- Frontend: React 19, TypeScript, Vite.
- Backend: Node.js 20, Express, TypeScript, Zod.
- Assistant: provider adapters for LM Studio, OpenAI, and Anthropic.
- Persistence: Markdown files in a local vault.
- Testing: Vitest and Supertest.
- Runtime: Docker Compose, Nginx, Node.js.

## Demo With Docker

Requirements:

- Docker Desktop or Docker Engine with Compose.
- LM Studio, OpenAI, or Anthropic only if the assistant will be used.

```bash
docker compose -f compose.yaml -f compose.demo.yaml up --build
```

Open:

- Application: [http://localhost:5173](http://localhost:5173)
- Swagger UI: [http://localhost:3001/api-docs](http://localhost:3001/api-docs)
- Health check: [http://localhost:3001/health](http://localhost:3001/health)

This is the recommended demo command. It seeds tasks for the current week before starting the app. The Docker demo vault is fixed at `/app/vault` inside the containers and is stored in the `tasky_vault` Docker volume; it is not configurable from the Settings UI.

Run Docker without demo seeds:

```bash
docker compose up --build
```

Docker stores the vault in an internal named volume, so generated task files are not written to the repository. See [Docker documentation](_docs/docker.md) for seed, assistant provider, and volume details.

## Local Development

Requirements:

- Node.js 20+
- npm
- Optional: LM Studio listening on `http://localhost:1234/v1`, or hosted provider API keys for assistant requests

Run the local app with one command:

```bash
npm run local
```

This installs backend/frontend dependencies if they are missing, creates `.env` files from `.env.example` if needed, and starts both servers.

To prepare dependencies without starting the app:

```bash
npm run setup
```

The frontend runs at `http://localhost:5173`. In local development, `frontend/.env` points API requests directly to `http://localhost:3001/api`.

The local app does not seed by default. It uses the vault path from settings when `TASKY_VAULT_PATH` is not set. Changing the vault folder in Settings creates the required files in the new folder, but it does not copy tasks or assistant chats automatically.

Optional local seed:

```bash
cd backend
npm run seed
```

Configure the assistant in `backend/.env`:

```env
ASSISTANT_PROVIDER=lmstudio
ASSISTANT_MODEL=
ASSISTANT_BASE_URL=
ASSISTANT_API_KEY=
```

Use `openai` or `anthropic` as `ASSISTANT_PROVIDER` with the same `ASSISTANT_*` variables. See [Assistant design](_docs/assistant.md) for provider defaults, Docker notes, tracing, and tool safety rules.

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
- [Interface behavior](_docs/interface.md)
- [Vault data format](_docs/vault-format.md)
- [Assistant design](_docs/assistant.md)

## Repository Layout

```text
backend/       Express modular monolith: tasks, settings, assistant, shared
frontend/      React features: tasks, settings, assistant, shared
_docs/         Technical documentation
compose.yaml   Full application runtime
```

Backend modules expose limited public APIs from `backend/src/modules/*/index.ts`. Frontend features are composed from `frontend/src/features/*`. See [Architecture](_docs/architecture.md) for dependency rules and extension guidance.

Tasky intentionally treats the vault as the source of truth. Existing task formatting and business behavior must be preserved when extending the project.
