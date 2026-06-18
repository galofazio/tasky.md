# Assistant

## Runtime

The assistant is provider-selected at runtime. The default is LM Studio because Tasky is local-first, but the same assistant orchestration can use LM Studio, OpenAI, or Anthropic.

Its backend implementation is contained in `backend/src/modules/assistant`.

Default provider:

```text
ASSISTANT_PROVIDER=lmstudio
ASSISTANT_BASE_URL=
ASSISTANT_MODEL=
ASSISTANT_API_KEY=
```

When `ASSISTANT_PROVIDER=lmstudio`, empty values map to:

```text
ASSISTANT_BASE_URL=http://localhost:1234/v1
ASSISTANT_MODEL=qwen3-coder-30b
ASSISTANT_API_KEY=lm-studio
```

Docker uses the same variable names. Set `ASSISTANT_BASE_URL=http://host.docker.internal:1234/v1` for LM Studio in Docker.

Provider selection:

```text
ASSISTANT_PROVIDER=lmstudio | openai | anthropic
```

The same connection variables are used for every provider:

```text
ASSISTANT_BASE_URL
ASSISTANT_MODEL
ASSISTANT_API_KEY
```

Provider defaults:

```text
lmstudio: base URL http://localhost:1234/v1, model qwen3-coder-30b, API key lm-studio
openai: default OpenAI base URL, model gpt-4.1-mini, API key must be set
anthropic: default Anthropic base URL, model claude-sonnet-4-6, API key must be set
```

## Request Flow

1. The route calls the assistant controller.
2. The controller validates the message and calls `assistant.service.ts`.
3. Chat history is loaded through `chatHistory.repository.ts` from `VAULT_ROOT/assistant`.
4. Relative dates are resolved in `USER_TIMEZONE`.
5. Schedule questions use deterministic local retrieval.
6. Other requests enter the provider-neutral model tool loop.
7. Requested vault tools execute locally under the backend safety rules.
8. The service appends the exchange to the chat Markdown file.

## Provider Architecture

`runAgent.ts` owns the assistant loop and is provider-neutral. It builds Tasky's internal message and tool shapes, calls the configured provider, executes any requested vault tools, and feeds tool results back into the loop.

Provider-specific code lives under `backend/src/modules/assistant/providers`:

- `assistantProvider.ts`: Tasky's internal message, tool, and response contract.
- `openAiCompatibleProvider.ts`: canonical OpenAI-compatible chat completions adapter.
- `lmStudioProvider.ts`: LM Studio wrapper around the OpenAI-compatible adapter.
- `openAiProvider.ts`: OpenAI wrapper around the OpenAI-compatible adapter.
- `anthropicProvider.ts`: Anthropic Messages API adapter.
- `providerFactory.ts`: runtime provider selection from environment.

The OpenAI-compatible adapter is the source of truth for LM Studio and OpenAI behavior. Anthropic has a separate mapper because Claude represents tool calls and tool results as content blocks rather than OpenAI-style `tool` messages.

## Filesystem Tools

The model receives generic vault tools:

- `list_dir`
- `glob_files`
- `read_file`
- `write_file`
- `append_to_file`
- `replace_in_file`
- `search_in_files`

All paths are resolved inside `VAULT_ROOT`. Path traversal, symbolic-link recursion, `.git`, and `node_modules` traversal are blocked.

Existing files must be read immediately before writing. `write_file` requires the returned SHA-256 hash, rejects stale writes, creates a `.bak`, and blocks unexpectedly large content removal unless the user explicitly requested it.

For small edits, the assistant should prefer the smaller generic edit tools:

- `append_to_file` adds a small amount of content, such as one new task line, after a hash-checked `read_file`.
- `replace_in_file` replaces exact text after a hash-checked `read_file`.
- `write_file` remains available for full-file rewrites, but should not be used for simple appends or one-fragment edits.

Task files use the same generic tools. The system prompt requires inspecting the existing format and preserving every unrelated line.

The provider never enforces vault permissions. Permissions are enforced only by local backend tool code, so LM Studio, OpenAI, and Anthropic share the same filesystem scope, path traversal protection, backup behavior, and write safety checks.

Set `ASSISTANT_TRACE=1` to log model-call timings and tool errors in the backend logs. This is useful when a provider is slow or a safe-write check rejects an edit.

## Edit Strategy

The assistant deliberately uses generic filesystem tools rather than task CRUD tools. The backend still does not expose assistant-only operations like `create_task` or `update_task`.

For common edits, the expected flow is:

```text
read_file("tasks.md")
append_to_file("tasks.md", one complete task line, expectedHash=fileHash)
final answer
```

For small updates:

```text
read_file("tasks.md")
replace_in_file("tasks.md", exact old text, exact new text, expectedHash=fileHash)
final answer
```

For broad rewrites, `write_file` is still available, but it is intentionally guarded more aggressively because it sends the entire file content through the model. Full rewrites are slower, more prone to provider tool-call formatting errors, and have a larger blast radius.

All edit tools create a `.bak` backup before changing an existing file. If the file changed between `read_file` and the edit tool, the edit is rejected and the model must re-read the file and retry with the new hash.

## Task Creation

When creating a pending task, the assistant should:

1. Resolve temporal phrases to absolute dates in `USER_TIMEZONE`.
2. Read `tasks.md` directly.
3. Reuse the existing task line format.
4. Pick the next `order` for the resolved date when the file uses `order=`.
5. Append exactly one line with `append_to_file`.

Example target line:

```text
- [ ] date=2026-06-18 | status=pending | order=2 | title=Check the news about World Cup | id=<generated-id>
```

The exact fields should follow the style already present in the vault. The assistant must not invent new task fields.

## Error Handling

Provider and tool failures are normalized before reaching the UI.

Provider errors include:

- missing `ASSISTANT_API_KEY`
- invalid API key
- model not found or unavailable
- provider quota/rate limit
- provider network/connectivity failure
- request rejected by provider

Tool errors include:

- invalid JSON tool arguments
- missing or stale `expectedHash`
- attempted path traversal
- destructive rewrite rejection
- ambiguous replace text

With `ASSISTANT_TRACE=1`, backend logs include model-call timings, tool errors, and malformed tool-argument previews. Keep it off by default because logs can include snippets of vault content.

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
