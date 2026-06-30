export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Tasky API",
    version: "1.2.0",
    description: "REST API for Tasky's Markdown-backed task manager and local vault assistant."
  },
  servers: [{ url: "http://localhost:3001", description: "Local backend" }],
  tags: [
    { name: "System" },
    { name: "Tasks" },
    { name: "Settings" },
    { name: "Assistant" }
  ],
  paths: {
    "/health": {
      get: {
        tags: ["System"],
        summary: "Backend health check",
        responses: {
          "200": {
            description: "Backend is ready",
            content: { "application/json": { schema: { $ref: "#/components/schemas/HealthResponse" } } }
          }
        }
      }
    },
    "/api/tasks": {
      get: {
        tags: ["Tasks"],
        summary: "Search, filter, and sort tasks",
        parameters: [
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "status", in: "query", schema: { type: "array", items: { $ref: "#/components/schemas/EffectiveTaskStatus" } }, style: "form", explode: true },
          { name: "priority", in: "query", schema: { type: "array", items: { $ref: "#/components/schemas/TaskPriority" } }, style: "form", explode: true },
          { name: "tag", in: "query", schema: { type: "array", items: { type: "string" } }, style: "form", explode: true },
          { name: "date", in: "query", schema: { type: "string", format: "date" } },
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer", minimum: 1, maximum: 12 } },
          { name: "dateFrom", in: "query", schema: { type: "string", format: "date" } },
          { name: "dateTo", in: "query", schema: { type: "string", format: "date" } },
          { name: "sort", in: "query", schema: { type: "string", enum: ["date", "priority", "status", "tag"] } },
          { name: "direction", in: "query", schema: { type: "string", enum: ["asc", "desc"] } }
        ],
        responses: { "200": { description: "Task collections", content: { "application/json": { schema: { $ref: "#/components/schemas/AllTasksResponse" } } } } }
      },
      post: {
        tags: ["Tasks"],
        summary: "Create a task",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/TaskInput" } } } },
        responses: {
          "201": { description: "Created task", content: { "application/json": { schema: { $ref: "#/components/schemas/Task" } } } },
          "400": { $ref: "#/components/responses/BadRequest" }
        }
      }
    },
    "/api/tasks/week": {
      get: {
        tags: ["Tasks"],
        summary: "List overdue tasks and the next seven days",
        responses: { "200": { description: "Weekly task view", content: { "application/json": { schema: { $ref: "#/components/schemas/WeekResponse" } } } } }
      }
    },
    "/api/tasks/overdue": {
      get: {
        tags: ["Tasks"],
        summary: "List overdue pending tasks",
        responses: { "200": { description: "Overdue tasks", content: { "application/json": { schema: { type: "object", properties: { tasks: { type: "array", items: { $ref: "#/components/schemas/Task" } } } } } } } }
      }
    },
    "/api/tasks/day": {
      get: {
        tags: ["Tasks"],
        summary: "List tasks for one date",
        parameters: [{ name: "date", in: "query", required: true, schema: { type: "string", format: "date" } }],
        responses: {
          "200": { description: "Tasks for the date", content: { "application/json": { schema: { $ref: "#/components/schemas/DayResponse" } } } },
          "400": { $ref: "#/components/responses/BadRequest" }
        }
      }
    },
    "/api/tasks/month": {
      get: {
        tags: ["Tasks"],
        summary: "List pending tasks for one month",
        parameters: [
          { name: "year", in: "query", required: true, schema: { type: "integer" } },
          { name: "month", in: "query", required: true, schema: { type: "integer", minimum: 1, maximum: 12 } }
        ],
        responses: {
          "200": { description: "Monthly tasks", content: { "application/json": { schema: { $ref: "#/components/schemas/MonthResponse" } } } },
          "400": { $ref: "#/components/responses/BadRequest" }
        }
      }
    },
    "/api/tasks/{id}": {
      put: {
        tags: ["Tasks"],
        summary: "Update a pending task",
        parameters: [{ $ref: "#/components/parameters/TaskId" }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/TaskInput" } } } },
        responses: {
          "200": { description: "Updated task", content: { "application/json": { schema: { $ref: "#/components/schemas/Task" } } } },
          "400": { $ref: "#/components/responses/BadRequest" },
          "404": { $ref: "#/components/responses/NotFound" }
        }
      },
      delete: {
        tags: ["Tasks"],
        summary: "Delete a pending task",
        parameters: [{ $ref: "#/components/parameters/TaskId" }],
        responses: {
          "204": { description: "Task deleted" },
          "404": { $ref: "#/components/responses/NotFound" }
        }
      }
    },
    "/api/tasks/{id}/complete": {
      post: {
        tags: ["Tasks"],
        summary: "Complete a pending task",
        parameters: [{ $ref: "#/components/parameters/TaskId" }],
        responses: {
          "200": { description: "Completed task", content: { "application/json": { schema: { $ref: "#/components/schemas/Task" } } } },
          "404": { $ref: "#/components/responses/NotFound" }
        }
      }
    },
    "/api/tasks/{id}/completed": {
      put: {
        tags: ["Tasks"],
        summary: "Update a completed task without changing completedAt",
        parameters: [{ $ref: "#/components/parameters/TaskId" }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/TaskInput" } } } },
        responses: {
          "200": { description: "Updated completed task", content: { "application/json": { schema: { $ref: "#/components/schemas/Task" } } } },
          "400": { $ref: "#/components/responses/BadRequest" },
          "404": { $ref: "#/components/responses/NotFound" }
        }
      }
    },
    "/api/tasks/{id}/reopen": {
      post: {
        tags: ["Tasks"],
        summary: "Reopen a completed task",
        parameters: [{ $ref: "#/components/parameters/TaskId" }],
        responses: {
          "200": { description: "Reopened task", content: { "application/json": { schema: { $ref: "#/components/schemas/Task" } } } },
          "404": { $ref: "#/components/responses/NotFound" }
        }
      }
    },
    "/api/settings": {
      get: {
        tags: ["Settings"],
        summary: "Read application settings",
        responses: { "200": { description: "Current settings", content: { "application/json": { schema: { $ref: "#/components/schemas/Settings" } } } } }
      },
      put: {
        tags: ["Settings"],
        summary: "Update application settings",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/Settings" } } } },
        responses: {
          "200": { description: "Updated settings", content: { "application/json": { schema: { $ref: "#/components/schemas/Settings" } } } },
          "400": { $ref: "#/components/responses/BadRequest" }
        }
      }
    },
    "/api/assistant/chat": {
      post: {
        tags: ["Assistant"],
        summary: "Send a message to the local vault assistant",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/AssistantChatRequest" } } } },
        responses: {
          "200": { description: "Assistant response", content: { "application/json": { schema: { $ref: "#/components/schemas/AssistantChatResponse" } } } },
          "400": { $ref: "#/components/responses/BadRequest" }
        }
      }
    },
    "/api/assistant/chats": {
      get: {
        tags: ["Assistant"],
        summary: "List persisted assistant chats",
        responses: { "200": { description: "Chat summaries", content: { "application/json": { schema: { type: "object", properties: { chats: { type: "array", items: { $ref: "#/components/schemas/ChatSummary" } } } } } } } }
      }
    },
    "/api/assistant/chats/{chatId}": {
      get: {
        tags: ["Assistant"],
        summary: "Read one persisted assistant chat",
        parameters: [{ name: "chatId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Chat history", content: { "application/json": { schema: { $ref: "#/components/schemas/ChatHistory" } } } },
          "404": { $ref: "#/components/responses/NotFound" }
        }
      },
      delete: {
        tags: ["Assistant"],
        summary: "Delete one persisted assistant chat",
        parameters: [{ name: "chatId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "204": { description: "Chat deleted" },
          "404": { $ref: "#/components/responses/NotFound" }
        }
      }
    }
  },
  components: {
    parameters: {
      TaskId: { name: "id", in: "path", required: true, schema: { type: "string" } }
    },
    responses: {
      BadRequest: { description: "Invalid request", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
      NotFound: { description: "Resource not found", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
      InternalError: { description: "Unexpected internal failure", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }
    },
    schemas: {
      ErrorResponse: {
        type: "object",
        required: ["error"],
        properties: { error: { type: "string" } }
      },
      HealthResponse: {
        type: "object",
        required: ["ok", "settingsFile"],
        properties: { ok: { type: "boolean" }, settingsFile: { type: "string" } }
      },
      TaskStatus: { type: "string", enum: ["pending", "inprogress", "completed"] },
      EffectiveTaskStatus: { type: "string", enum: ["pending", "inprogress", "completed", "archived"] },
      TaskPriority: { type: "string", enum: ["low", "medium", "high"] },
      TaskInput: {
        type: "object",
        required: ["date", "title"],
        properties: {
          date: { type: "string", format: "date" },
          title: { type: "string", minLength: 1 },
          status: { $ref: "#/components/schemas/TaskStatus" },
          priority: { $ref: "#/components/schemas/TaskPriority" },
          order: { type: "integer", minimum: 1 },
          time: { type: "string", pattern: "^(?:[01]\\d|2[0-3]):[0-5]\\d$" },
          description: { type: "string" },
          recurrence: { type: "string" },
          location: { type: "string" },
          tag: { type: "string" },
          notePath: { type: "string" }
        }
      },
      Task: {
        allOf: [
          { $ref: "#/components/schemas/TaskInput" },
          {
            type: "object",
            required: ["id", "status"],
            properties: {
              id: { type: "string" },
              status: { $ref: "#/components/schemas/TaskStatus" },
              completedAt: { type: "string", format: "date-time" },
              effectiveStatus: { $ref: "#/components/schemas/EffectiveTaskStatus" }
            }
          }
        ]
      },
      AllTasksResponse: {
        type: "object",
        properties: {
          tasks: { type: "array", items: { $ref: "#/components/schemas/Task" } },
          pending: { type: "array", items: { $ref: "#/components/schemas/Task" } },
          completed: { type: "array", items: { $ref: "#/components/schemas/Task" } },
          archived: { type: "array", items: { $ref: "#/components/schemas/Task" } },
          counts: {
            type: "object",
            properties: {
              pending: { type: "integer" }, inprogress: { type: "integer" }, completed: { type: "integer" }, archived: { type: "integer" }
            }
          }
        }
      },
      DayResponse: {
        type: "object",
        properties: {
          date: { type: "string", format: "date" },
          pending: { type: "array", items: { $ref: "#/components/schemas/Task" } },
          completed: { type: "array", items: { $ref: "#/components/schemas/Task" } }
        }
      },
      WeekResponse: {
        type: "object",
        properties: {
          overdue: { type: "array", items: { $ref: "#/components/schemas/Task" } },
          days: {
            type: "array",
            items: {
              type: "object",
              properties: {
                date: { type: "string", format: "date" },
                tasks: { type: "array", items: { $ref: "#/components/schemas/Task" } }
              }
            }
          }
        }
      },
      MonthResponse: {
        type: "object",
        properties: {
          year: { type: "integer" },
          month: { type: "integer" },
          tasks: { type: "array", items: { $ref: "#/components/schemas/Task" } }
        }
      },
      TagSetting: {
        type: "object",
        required: ["title", "hex"],
        properties: { title: { type: "string" }, hex: { type: "string", pattern: "^#" } }
      },
      Settings: {
        type: "object",
        required: ["vaultPath", "colorMode", "accentColor", "assistant", "tags"],
        properties: {
          vaultPath: { type: "string" },
          colorMode: { type: "string", enum: ["light", "dark"] },
          accentColor: { type: "string", pattern: "^#(?:[0-9a-fA-F]{3}){1,2}$" },
          assistant: {
            type: "object",
            required: ["provider", "model", "apiKey"],
            properties: {
              provider: { type: "string", enum: ["lmstudio", "openai", "anthropic"] },
              model: { type: "string" },
              apiKey: { type: "string" }
            }
          },
          tags: { type: "array", items: { $ref: "#/components/schemas/TagSetting" } }
        }
      },
      AssistantChatRequest: {
        type: "object",
        required: ["message"],
        properties: { message: { type: "string" }, chatId: { type: "string" } }
      },
      ResolvedDate: {
        type: "object",
        properties: {
          phrase: { type: "string" },
          label: { type: "string" },
          startDate: { type: "string", format: "date" },
          endDate: { type: "string", format: "date" },
          ambiguous: { type: "boolean" }
        }
      },
      AssistantChatResponse: {
        type: "object",
        properties: {
          chatId: { type: "string" },
          chatTitle: { type: "string" },
          reply: { type: "string" },
          resolvedDates: { type: "array", items: { $ref: "#/components/schemas/ResolvedDate" } },
          durationMs: { type: "number" },
          didMutateTasks: { type: "boolean" }
        }
      },
      ChatSummary: {
        type: "object",
        properties: {
          chatId: { type: "string" },
          title: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          messageCount: { type: "integer" }
        }
      },
      ChatMessage: {
        type: "object",
        properties: {
          role: { type: "string", enum: ["user", "assistant"] },
          content: { type: "string" },
          timestamp: { type: "string", format: "date-time" }
        }
      },
      ChatHistory: {
        type: "object",
        properties: {
          chatId: { type: "string" },
          chatTitle: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          messages: { type: "array", items: { $ref: "#/components/schemas/ChatMessage" } }
        }
      }
    }
  }
} as const;
