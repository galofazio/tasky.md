import type { NextFunction, Request, RequestHandler, Response } from "express";
import { Router } from "express";
import { z } from "zod";
import { runAgent } from "../assistant/runAgent.js";

const assistantChatSchema = z.object({
  message: z.string().trim().min(1)
});

export const assistantRouter = Router();

function createAsyncRouteHandler(handler: RequestHandler): RequestHandler {
  return async (request: Request, response: Response, next: NextFunction) => {
    try {
      await handler(request, response, next);
    } catch (error) {
      next(error);
    }
  };
}

assistantRouter.post(
  "/chat",
  createAsyncRouteHandler(async (request, response) => {
    const { message } = assistantChatSchema.parse(request.body);
    const startedAt = Date.now();
    const result = await runAgent(message);
    response.json({
      ...result,
      durationMs: Date.now() - startedAt
    });
  })
);
