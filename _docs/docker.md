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

## LM Studio

LM Studio runs on the host, outside Compose. Load a model and start its local server before using the assistant.

Defaults:

```text
Base URL: http://host.docker.internal:1234/v1
Model: qwen3-coder-30b
API key: lm-studio
```

Override values when starting Compose:

```powershell
$env:LM_STUDIO_MODEL = "your-loaded-model"
docker compose -f compose.yaml -f compose.demo.yaml up --build
```

On Linux, Compose maps `host.docker.internal` through `host-gateway`.

The task UI and REST API remain usable when LM Studio is not running. Only assistant requests fail.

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

Validate Compose configuration:

```bash
docker compose config
```
