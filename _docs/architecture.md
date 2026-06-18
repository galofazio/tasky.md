# Architecture

## Overview

Tasky is a module-oriented modular monolith. The backend and frontend are deployed as one application, but code is grouped by business capability rather than by global technical layer.

```mermaid
flowchart LR
  Browser["React application"] -->|HTTP /api| API["Express composition root"]
  API --> Tasks["Tasks module"]
  API --> Settings["Settings module"]
  API --> Assistant["Assistant module"]
  Tasks --> Vault["Markdown vault"]
  Settings --> Vault
  Assistant --> Vault
  Assistant --> Provider["Assistant provider\nLM Studio | OpenAI | Anthropic"]
```

The vault remains the source of truth. API contracts, task ordering, recurrence, backups, assistant behavior, and Markdown formats are intentionally unchanged.

## Backend Layout

```text
backend/src/
  app.ts
  index.ts
  server.ts
  modules/
    tasks/
      index.ts
      tasks.routes.ts
      tasks.controller.ts
      task.service.ts
      task.repository.ts
      task.schema.ts
      task*.type.ts
      taskParser.ts
      taskSerializer.ts
      recurrenceUtil.ts
    settings/
      index.ts
      settings.routes.ts
      settings.controller.ts
      settings.service.ts
      settings.repository.ts
      settings.schema.ts
      settings*.type.ts
    assistant/
      index.ts
      assistant.routes.ts
      assistant.controller.ts
      assistant.service.ts
      chatHistory.repository.ts
      runAgent.ts
      tools.ts
      scheduleLookup.ts
      runtimeContext.ts
      providers/
        assistantProvider.ts
        openAiCompatibleProvider.ts
        lmStudioProvider.ts
        openAiProvider.ts
        anthropicProvider.ts
        providerFactory.ts
  shared/
    config/
    docs/
    http/
    infrastructure/
```

`app.ts` is the composition root. It mounts each public router and injects the settings-backed vault path provider into the tasks module. `server.ts` owns process startup and environment loading.

### Layer Responsibilities

- Routes declare paths and HTTP verbs, then call controllers.
- Controllers validate transport input and call services.
- Services implement use cases and business rules.
- Repositories own persistence and file mapping.
- Schemas validate module input.
- Module utilities support only that module's domain behavior.
- `shared` contains code that has no business ownership, including HTTP error handling, environment access, Swagger registration, and backup-aware file infrastructure.

```mermaid
flowchart LR
  Route --> Controller --> Service --> Repository --> Files["Vault files"]
  Service --> PublicAPI["Another module's public index.ts"]
  Repository --> SharedInfra["Shared filesystem infrastructure"]
```

Repositories never import services. A module cannot import another module's internal files.

## Public Module APIs

Each backend module exposes a limited `index.ts`.

- `tasks`: `tasksRouter`, `configureTasksModule`, `propagateTaskTagRenames`, task parser, and public task types.
- `settings`: `settingsRouter`, settings lifecycle operations, settings file path, and public settings types.
- `assistant`: `assistantRouter`.

Cross-module access is explicit:

- Settings calls `propagateTaskTagRenames` through `modules/tasks/index.ts`.
- Assistant uses the task parser and task type through `modules/tasks/index.ts`.
- Tasks does not import settings. The composition root injects `getSettings()` as the vault path provider.

```mermaid
flowchart TD
  App["app.ts composition root"] --> Tasks
  App --> Settings
  App --> Assistant
  Settings -->|"public API only"| Tasks
  Assistant -->|"public parser/types only"| Tasks
  Tasks --> Shared
  Settings --> Shared
  Assistant --> Shared
```

This graph is acyclic and is checked by `backend/_tests/architecture/module-boundaries.test.ts`.

## Backend Data Flows

### Create a task

1. `POST /api/tasks` reaches `tasks.routes.ts`.
2. The route invokes `tasks.controller.ts`.
3. The controller passes input to `task.service.ts`.
4. The service validates input and applies ordering rules.
5. `task.repository.ts` resolves the injected vault path.
6. The repository serializes the task file.
7. Shared file infrastructure creates a `.bak` and writes Markdown.

### Rename a tag

1. `PUT /api/settings` reaches the settings controller and service.
2. Settings validates the new settings.
3. Settings calls the public tasks operation `propagateTaskTagRenames`.
4. Tasks reads, updates, sorts, and writes pending and completed tasks through its repository.
5. Settings writes the settings files through its own repository.

Settings never parses or serializes task files, and the task repository never reads settings.

### Assistant request

1. The assistant controller validates the message and calls `assistant.service.ts`.
2. The service loads chat history from `chatHistory.repository.ts`.
3. `runAgent.ts` resolves dates, performs deterministic schedule lookup when applicable, or runs the provider-neutral tool loop.
4. Generic vault tools enforce `VAULT_ROOT`, safe writes, backups, and path traversal protection.
5. The configured provider adapter maps Tasky's internal messages/tools to LM Studio, OpenAI, or Anthropic.
6. The service persists the exchange and returns the existing API response.

## Frontend Layout

```text
frontend/src/
  App/
    App.tsx
    App.css
  features/
    tasks/
      api/
      components/
      hooks/
      types/
      utils/
      index.ts
    settings/
      api/
      components/
      hooks/
      types/
      index.ts
    assistant/
      api/
      components/
      types/
      index.ts
  shared/
    api/
    ui/
    utils/
```

`App.tsx` is the frontend composition root. It combines feature hooks and components without implementing task, settings, or assistant behavior.

- Feature API files define endpoint-specific calls.
- `shared/api/httpClient.ts` owns generic fetch and error handling.
- Feature types describe only that feature's contracts.
- Feature components remain colocated with their unchanged CSS.
- Shared UI contains domain-neutral shell components such as the header and modal shell.

The former task workspace hook is split into:

- `useTaskData`: loading, date slices, refresh, and errors.
- `useTaskActions`: task mutations and recurrence-aware workflows.
- `useTaskSelection`: task modal selection state.
- `useMonthNavigation`: calendar navigation.
- `useTaskWorkspace`: a small tasks-feature facade that composes those hooks.
- `useSettingsWorkspace`: settings loading, theme application, tag colors, and modal state.

```mermaid
flowchart LR
  App --> TasksFeature["tasks/index.ts"]
  App --> SettingsFeature["settings/index.ts"]
  App --> AssistantFeature["assistant/index.ts"]
  TasksFeature --> Http["shared/api/httpClient.ts"]
  SettingsFeature --> Http
  AssistantFeature --> Http
  App --> SharedUI["shared/ui"]
```

## Dependency Rules

1. Routes call controllers; controllers call services; services call repositories.
2. Repositories do not import services or HTTP code.
3. Backend cross-module imports target the other module's `index.ts`.
4. Module internals may import shared code; shared code must not import feature modules.
5. `app.ts` and `App.tsx` are composition roots and may depend on module public APIs.
6. Frontend features use shared HTTP/UI utilities but do not reach into another feature's internal folders.
7. Vault parsing, serialization, ordering, and recurrence remain owned by tasks.
8. OpenAPI remains in `backend/src/shared/docs/openapi.ts` because it describes the composed public application.

## Adding a Module

1. Create `backend/src/modules/<module>` and/or `frontend/src/features/<feature>`.
2. Define the smallest useful public `index.ts`.
3. Keep HTTP, application, and persistence responsibilities separated.
4. Mount the backend router in `app.ts` or compose the frontend feature in `App.tsx`.
5. Use another module only through its public API.
6. Add unit tests under `backend/_tests/modules/<module>`.
7. Extend boundary tests when a new module name is introduced.
8. Update OpenAPI and the relevant `_docs` files.

## Decision and Rationale

### Problems with the previous horizontal architecture

The previous structure grouped all routes, controllers, services, repositories, types, and utilities into global folders. Understanding one feature required navigating across many directories. Ownership was unclear, generic barrels exposed unrelated types, and cross-feature coupling was easy to introduce.

Two concrete violations resulted:

- The task repository imported the settings service to discover the vault path.
- The settings service parsed and wrote task files directly to propagate tag renames.

Those dependencies mixed persistence and business ownership and created a path toward circular coupling.

### Decision

Use a module-oriented modular monolith, with business capabilities as the primary boundary and conventional route/controller/service/repository layers inside each backend module.

This keeps deployment and runtime simple while making ownership, dependency direction, and extension points explicit.

### Alternatives considered

**Retain horizontal layers**

Lowest migration cost, but it would preserve scattered feature code and weak ownership boundaries. Additional conventions alone would not prevent the existing settings/tasks coupling.

**Clean or hexagonal architecture**

Ports, adapters, entities, and use-case boundaries could provide stronger isolation. For this application size, the additional interfaces and mapping layers would add ceremony without a proportional testing or replacement need.

**Microservices**

Independent services would provide deployment isolation, but Tasky shares one local vault, one API process, and one UI. Distributed networking, versioning, deployment, and consistency costs would be unjustified and would complicate local-first operation.

### Benefits

- Feature ownership is visible from the directory structure.
- Changes usually remain within one module.
- Cross-module dependencies are explicit and testable.
- Repository and service responsibilities are clearer.
- New features can be added without expanding global technical folders.
- Runtime, API, UI, and deployment behavior remain unchanged.

### Costs and consequences

- Some files are intentionally duplicated by role across modules.
- Public `index.ts` files require discipline and review.
- The composition roots perform a small amount of dependency wiring.
- The static boundary test must be updated when adding modules.
- This is still one deployable application; module isolation is architectural, not process-level.
- Shared code must remain narrowly scoped to avoid recreating a global dumping ground.
