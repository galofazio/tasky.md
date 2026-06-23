# Docker

## Demo Start

From the repository root:

```bash
docker compose -f compose.yaml -f compose.demo.yaml up --build
```

Services:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3001`
- Swagger: `http://localhost:3001/api-docs`

This is the main Docker demo workflow. It runs the seed container first, then starts backend and frontend. The seed uses the current date and `USER_TIMEZONE`; it does not contain hardcoded calendar dates. It writes:

- `tasks.md`
- `completedTasks.md`
- `settings.md`
- an empty `audit.jsonl`
- an `assistant/` directory

If the Docker vault already has tasks, the seed exits successfully without overwriting them. To intentionally regenerate the demo data:

```powershell
$env:SEED_FORCE = "true"
docker compose -f compose.yaml -f compose.demo.yaml run --rm seed
Remove-Item Env:SEED_FORCE
```

## Start Without Seeds

Use the base Compose file when you want the Docker app without demo seed generation:

```bash
docker compose up --build
```

Stop services:

```bash
docker compose down
```

Remove all Docker-managed app data:

```bash
docker compose down --volumes
```

## Storage

Docker stores the task vault in the named `tasky_vault` volume mounted at `/app/vault`. Task files and assistant history remain available after containers are recreated, but they are not written into the repository and are not pushed to Git.

Application settings are stored in the named `tasky_config` volume. Docker forces the effective task vault to `/app/vault`, so the vault folder is not configurable from the Settings UI in Docker. This keeps the demo self-contained and avoids pretending that arbitrary host paths are reachable from inside the container.

## Assistant Provider

The backend container reads assistant configuration from `backend/.env`. Compose still forces Docker-specific storage paths (`/app/vault` and `/app/config`), but provider selection, model, base URL, and API key come from the same `ASSISTANT_*` variables used in local development.

Defaults:

```text
ASSISTANT_PROVIDER=lmstudio
ASSISTANT_BASE_URL=
ASSISTANT_MODEL=
ASSISTANT_API_KEY=
```

For LM Studio in Docker, set the base URL to the host bridge address:

```env
ASSISTANT_PROVIDER=lmstudio
ASSISTANT_BASE_URL=http://host.docker.internal:1234/v1
ASSISTANT_MODEL=qwen3-coder-30b
ASSISTANT_API_KEY=lm-studio
```

Use OpenAI:

```env
ASSISTANT_PROVIDER=openai
ASSISTANT_MODEL=gpt-4o-mini
ASSISTANT_BASE_URL=
ASSISTANT_API_KEY=your-openai-key
```

Use Anthropic:

```env
ASSISTANT_PROVIDER=anthropic
ASSISTANT_MODEL=claude-sonnet-4-6
ASSISTANT_BASE_URL=
ASSISTANT_API_KEY=your-anthropic-key
```

On Linux, Compose maps `host.docker.internal` through `host-gateway`.

After changing `backend/.env`, recreate the backend container so Docker receives the new environment:

```bash
docker compose up -d --force-recreate backend
```

After changing backend code, rebuild as well:

```bash
docker compose up -d --build --force-recreate backend
```

The task UI and REST API remain usable when the configured provider is not available. Only assistant requests fail.

## Rebuild One Service

```bash
docker compose build backend
docker compose up -d backend
```

```bash
docker compose build frontend
docker compose up -d frontend
```

## Troubleshooting

Inspect service status:

```bash
docker compose ps
```

Inspect logs:

```bash
docker compose logs backend
docker compose logs frontend
```

Check the assistant environment inside the running backend container:

```bash
docker compose exec backend sh -lc "env | sort | grep '^ASSISTANT_'"
```

Do not paste API keys into issues or chat logs. If you need to share the output, redact `ASSISTANT_API_KEY`.

Follow assistant tool execution:

```env
ASSISTANT_TRACE=1
```

Then recreate the backend container and watch logs:

```bash
docker compose up -d --force-recreate backend
docker compose logs -f backend
```

Common assistant failures:

- `Could not reach LM Studio`: the container is using `ASSISTANT_PROVIDER=lmstudio`; check `backend/.env` and recreate the container.
- `OpenAI rejected the assistant API key`: check `ASSISTANT_API_KEY`.
- `model not found`: check `ASSISTANT_MODEL`.
- `Invalid JSON tool arguments`: rebuild the backend so the strict tool schema and tolerant parser are active.
- repeated write failures: enable `ASSISTANT_TRACE=1` and inspect the tool errors.

Validate Compose configuration:

```bash
docker compose config
```
