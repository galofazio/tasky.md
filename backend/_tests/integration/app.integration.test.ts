import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";

describe("backend application", () => {
  const app = createApp();

  it("serves health information", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ ok: true });
  });

  it("serves the OpenAPI document", async () => {
    const response = await request(app).get("/api-docs.json");

    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe("3.0.3");
    expect(response.body.paths).toHaveProperty("/api/tasks");
  });

  it("uses the centralized error response for invalid task queries", async () => {
    const response = await request(app).get("/api/tasks/day?date=invalid");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Invalid date" });
  });
});
