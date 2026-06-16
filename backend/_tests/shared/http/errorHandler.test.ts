import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { errorHandler } from "../../../src/shared/http/errorHandler.js";
import { NotFoundError } from "../../../src/shared/http/httpError.js";

describe("centralized error handler", () => {
  it("returns 400 for validation errors", () => {
    const response = givenResponse();
    const validationError = z.string().min(1, "Value is required").safeParse("").error;

    errorHandler(validationError, {} as Request, response, vi.fn() as NextFunction);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith({ error: "Value is required" });
  });

  it("returns the explicit status for known HTTP errors", () => {
    const response = givenResponse();

    errorHandler(new NotFoundError("Task not found"), {} as Request, response, vi.fn() as NextFunction);

    expect(response.status).toHaveBeenCalledWith(404);
  });

  it("returns 500 without exposing internal error details", () => {
    const response = givenResponse();

    errorHandler(new Error("disk path and credentials"), {} as Request, response, vi.fn() as NextFunction);

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({ error: "Internal server error" });
  });
});

function givenResponse(): Response {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn()
  } as unknown as Response;
}

