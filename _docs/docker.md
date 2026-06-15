# Docker

## Start The Application

From the repository root:

```bash
docker compose up --build
```

Services:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3001`
- Swagger: `http://localhost:3001/api-docs`

Stop services:

```bash
docker compose down
```

Remove the internal settings volume as well:

```bash
docker compose down --volumes
```

## Storage

The host `vault/` directory is bind-mounted at `/app/vault`. Task files and assistant history therefore remain available after containers are recreated.

Application settings are stored in the named `tasky_config` volume. Docker forces the effective task vault to `/app/vault`, so a host-specific path from `vault/settings.md` is not used inside the container.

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
docker compose up --build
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
