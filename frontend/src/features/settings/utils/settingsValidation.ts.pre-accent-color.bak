import type { AssistantProvider, ColorMode, Settings, TagSetting } from "../types/settings.types";

const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}){1,2}$/;

export type SettingsFormResult =
  | { settings: Settings; error: null }
  | { settings: null; error: string };

export function parseSettingsForm(
  vaultPath: string,
  colorMode: ColorMode,
  tagsText: string,
  assistantProvider: AssistantProvider,
  assistantModel: string,
  assistantApiKey: string
): SettingsFormResult {
  const normalizedVaultPath = vaultPath.trim();
  if (!normalizedVaultPath) {
    return { settings: null, error: "Vault path is required" };
  }

  const normalizedAssistantModel = assistantModel.trim();
  if (!normalizedAssistantModel) {
    return { settings: null, error: "Assistant model is required" };
  }

  const tags: TagSetting[] = [];
  for (const line of tagsText.split("\n")) {
    if (!line.trim()) {
      continue;
    }
    const parts = line.split("|").map((part) => part.trim());
    if (parts.length !== 2 || !parts[0] || !HEX_COLOR_PATTERN.test(parts[1] ?? "")) {
      return { settings: null, error: `Invalid tag "${line.trim()}". Use Title | #RRGGBB` };
    }
    tags.push({ title: parts[0], hex: parts[1] });
  }

  return {
    settings: {
      vaultPath: normalizedVaultPath,
      colorMode,
      assistant: {
        provider: assistantProvider,
        model: normalizedAssistantModel,
        apiKey: assistantApiKey.trim()
      },
      tags
    },
    error: null
  };
}
