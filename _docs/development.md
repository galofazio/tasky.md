# Development

## Requirements

- Node.js 20+
- npm
- Optional: Docker Desktop
- Optional: LM Studio for assistant development

## Initial Setup

Backend:

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run dev
```

Frontend:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Vite proxies `/api`, `/health`, and `/api-docs` to port `3001`.

## Backend Environment

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3001` | Backend port |
| `TASKY_SETTINGS_FILE` | `../vault/settings.md` | Settings file |
| `TASKY_VAULT_PATH` | unset | Runtime override for task storage |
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
docker compose up --build
```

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
4. Create `.bak` files before overwriting vault content.
5. Keep assistant paths inside `VAULT_ROOT`.
6. Import other modules only through their public `index.ts`.
7. Update `backend/src/shared/docs/openapi.ts` and `_docs/api.md` for API changes.
8. Run backend tests and both builds.
9. Validate Compose after Docker changes.
