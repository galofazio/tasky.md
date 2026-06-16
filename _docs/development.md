# Development

## Requirements

- Node.js 20+
- npm
- Optional: Docker Desktop
- Optional: LM Studio for assistant development

## Initial Setup

Run the local app with one command:

```powershell
npm run local
```

This installs backend/frontend dependencies if `node_modules` is missing, creates `.env` files from `.env.example` if needed, and starts both servers.

To force dependency installation without starting the servers:

```powershell
npm run setup
```

The local workflow does not seed by default.

Optional local seed for the vault configured by `TASKY_VAULT_PATH` or `VAULT_ROOT`:

```powershell
cd backend
npm run seed
```

The seed skips existing tasks unless `SEED_FORCE=true` is set.

In local development, `frontend/.env` sets `VITE_API_BASE_URL=http://localhost:3001/api`, so browser API calls go directly to the backend.

## Backend Environment

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3001` | Backend port |
| `TASKY_SETTINGS_FILE` | `../vault/settings.md` | Settings file |
| `TASKY_VAULT_PATH` | unset | Runtime override for task storage; leave unset locally to allow Settings to control the vault folder |
| `VAULT_ROOT` | `../vault` | Assistant filesystem boundary |
| `LM_STUDIO_BASE_URL` | `http://localhost:1234/v1` | OpenAI-compatible endpoint |
| `LM_STUDIO_MODEL` | `qwen3-coder-30b` | Model identifier |
| `LM_STUDIO_API_KEY` | `lm-studio` | Local API placeholder |
| `USER_TIMEZONE` | `America/Argentina/Buenos_Aires` | Temporal resolution |
| `ASSISTANT_MAX_STEPS` | `8` | Tool loop limit |
| `ASSISTANT_TEMPERATURE` | `0` | Model temperature |
| `ASSISTANT_MAX_TOKENS` | `320` | Response token limit |

Do not commit `backend/.env`.

## Verification

Backend:

```bash
npm test
npm run build
```

Frontend:

```bash
npm test
npm run build
```

Full runtime:

```bash
docker compose config
docker compose -f compose.yaml -f compose.demo.yaml up --build
```

Docker without seed:

```bash
docker compose up --build
```

## Local Vault Changes

When `TASKY_VAULT_PATH` is unset, changing the vault folder in Settings changes the active local vault path. The backend creates the required files and folders in the new location:

- `tasks.md`
- `completedTasks.md`
- `settings.md`
- `audit.jsonl`
- `assistant/`

Settings are written to the new vault. Existing tasks and assistant chats are not copied automatically; the frontend shows a toast reminding the user to copy old vault files into the new folder if they want to keep that data.

Verify:

```text
GET http://localhost:3001/health
GET http://localhost:3001/api-docs.json
http://localhost:5173
```

## Testing Strategy

- Module tests live under `backend/_tests/modules/tasks`, `settings`, and `assistant`.
- Service tests cover business rules, recurrence, and cross-module public operations.
- Repository tests cover Markdown persistence and backup-aware writes.
- Utility and schema tests cover parsing, serialization, and validation.
- Route tests cover controller and service wiring.
- Supertest integration tests cover validation, the main task lifecycle, monthly lookup, settings, assistant chat listing, and audit persistence against a temporary vault.
- Architecture tests enforce public module imports, repository direction, and an acyclic module graph.
- Assistant tests cover configuration, safe filesystem tools, deterministic date lookup, and model orchestration.

- Frontend unit tests cover form-level task and settings validation; the production build provides the TypeScript check.

## Change Checklist

1. Preserve existing Markdown formats.
2. Add behavior inside the owning module's service, not controllers.
3. Add persistence details to the owning module's repository.
4. Create `.bak` files before overwriting vault content in application workflows. Seed generation is a separate bootstrap tool and requires `SEED_FORCE=true` before overwriting existing task files.
5. Keep assistant paths inside `VAULT_ROOT`.
6. Import other modules only through their public `index.ts`.
7. Update `backend/src/shared/docs/openapi.ts` and `_docs/api.md` for API changes.
8. Run backend tests and both builds.
9. Validate Compose after Docker changes.
