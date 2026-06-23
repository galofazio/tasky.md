import type { Request, Response } from "express";
import { getSettings, updateSettings } from "./settings.service.js";

export async function getSettingsHandler(_request: Request, response: Response): Promise<void> {
  response.json(await getSettings());
}

export async function updateSettingsHandler(request: Request, response: Response): Promise<void> {
  response.json(await updateSettings(request.body));
}
