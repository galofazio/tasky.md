# Assistant

## Runtime

The assistant uses the official `openai` npm package against LM Studio's OpenAI-compatible API.
Its backend implementation is contained in `backend/src/modules/assistant`.

Default connection:

```text
http://localhost:1234/v1
model: qwen3-coder-30b
```

Docker uses `http://host.docker.internal:1234/v1`.

## Request Flow

1. The route calls the assistant controller.
2. The controller validates the message and calls `assistant.service.ts`.
3. Chat history is loaded through `chatHistory.repository.ts` from `VAULT_ROOT/assistant`.
4. Relative dates are resolved in `USER_TIMEZONE`.
5. Schedule questions use deterministic local retrieval.
6. Other requests enter the model tool loop.
7. The service appends the exchange to the chat Markdown file.

## Filesystem Tools

The model receives generic vault tools:

- `list_dir`
- `glob_files`
- `read_file`
- `write_file`
- `search_in_files`

All paths are resolved inside `VAULT_ROOT`. Path traversal, symbolic-link recursion, `.git`, and `node_modules` traversal are blocked.

Existing files must be read immediately before writing. `write_file` requires the returned SHA-256 hash, rejects stale writes, creates a `.bak`, and blocks unexpectedly large content removal unless the user explicitly requested it.

Task files use the same generic tools. The system prompt requires inspecting the existing format and preserving every unrelated line.

## Deterministic Schedule Lookup

Date-based questions do not rely solely on model interpretation. The backend:

1. Resolves temporal phrases to absolute dates.
2. Finds Markdown task files.
3. Parses tasks locally.
4. Filters by the resolved dates.
5. Sends the evidence to the model.
6. Applies standardized output when needed.

This keeps schedule answers grounded in vault data.

## Chat Storage

Chats are stored as Markdown with a JSON block. Existing chat files receive `.bak` backups before updates. Chat IDs are validated before paths are resolved.
