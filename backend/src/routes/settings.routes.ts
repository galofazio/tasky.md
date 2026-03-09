import type { NextFunction, Request, RequestHandler, Response } from "express";
import { Router } from "express";
import { getSettings, updateSettings } from "../services/settings.service.js";

export const settingsRouter = Router();

function createAsyncRouteHandler(handler: RequestHandler): RequestHandler {
  return async (request: Request, response: Response, next: NextFunction) => {
    try {
      await handler(request, response, next);
    } catch (error) {
      next(error);
    }
  };
}

settingsRouter.get(
  "/",
  createAsyncRouteHandler(async (_request, response) => {
    response.json(await getSettings());
  })
);

settingsRouter.put(
  "/",
  createAsyncRouteHandler(async (request, response) => {
    response.json(await updateSettings(request.body));
  })
);
