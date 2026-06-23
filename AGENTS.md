# AGENTS.md

This repository is an existing app with separate backend and frontend folders.

Project rules:
- Do not create a new standalone app.
- Implement all server-side AI assistant logic under `backend/`.
- Implement all UI/chat assistant code under `frontend/`.
- Reuse the existing repo structure, stack, scripts, and conventions whenever possible.
- Use TypeScript.

Assistant architecture rules:
- The assistant uses LM Studio at `http://localhost:1234/v1`.
- Read the model name from env, default `qwen3-coder-30b`.
- Use the official `openai` npm package against LM Studio’s OpenAI-compatible API.
- The assistant must operate through generic vault filesystem tools, not predefined task CRUD tools.

Vault behavior rules:
- The vault is the source of truth.
- Never invent the user’s task or note formats.
- Inspect existing files first and preserve formatting/style.
- Prefer minimal edits.
- Scope all filesystem access strictly to `VAULT_ROOT`.
- Prevent path traversal.
- Ignore `.git` and `node_modules` during searches/globs.
- Create a `.bak` backup before overwriting files.

Implementation rules:
- Keep changes minimal, readable, and easy to extend.
- Integrate into the existing backend/frontend rather than building parallel architecture.
- Before finishing, run relevant checks if available.
- Summarize what changed and how to run it.