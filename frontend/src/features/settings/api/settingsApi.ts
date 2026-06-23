import { apiRequest } from "../../../shared/api/httpClient";
import type { Settings } from "../types/settings.types";

export const settingsApi = {
  getSettings: () => apiRequest<Settings>("/settings"),
  updateSettings: (settings: Settings) =>
    apiRequest<Settings>("/settings", {
      method: "PUT",
      body: JSON.stringify(settings)
    })
};
