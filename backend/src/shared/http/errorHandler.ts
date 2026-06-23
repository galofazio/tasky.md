import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError } from "./httpError.js";

function getErrorMessage(error: unknown): string {
  if (error instanceof ZodError) {
    return error.issues.map((issue) => issue.message).join(", ");
  }

  if (error instanceof HttpError) {
    return error.message;
  }

  return "Internal server error";
}

function resolveErrorStatusCode(error: unknown): number {
  if (error instanceof ZodError) {
    return 400;
  }

  if (error instanceof HttpError) {
    return error.statusCode;
  }

  return 500;
}

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  const message = getErrorMessage(error);
  response.status(resolveErrorStatusCode(error)).json({ error: message });
};
