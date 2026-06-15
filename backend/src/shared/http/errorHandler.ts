import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

function getErrorMessage(error: unknown): string {
  if (error instanceof ZodError) {
    return error.issues.map((issue) => issue.message).join(", ");
  }

  return error instanceof Error ? error.message : "Unexpected error";
}

function resolveErrorStatusCode(error: unknown, message: string): number {
  if (error instanceof ZodError) {
    return 400;
  }

  return /not found/i.test(message) ? 404 : 400;
}

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  const message = getErrorMessage(error);
  response.status(resolveErrorStatusCode(error, message)).json({ error: message });
};
