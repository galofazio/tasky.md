import { Router } from "express";
import { asyncHandler } from "../../shared/http/asyncHandler.js";
import { getSettingsHandler, updateSettingsHandler } from "./settings.controller.js";

export const settingsRouter = Router();

settingsRouter.get("/", asyncHandler(getSettingsHandler));
settingsRouter.put("/", asyncHandler(updateSettingsHandler));
