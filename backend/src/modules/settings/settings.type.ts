import type { ColorMode } from "./color-mode.type.js";
import type { TagSetting } from "./tag-setting.type.js";

export type AssistantSettingsProvider = "lmstudio" | "openai" | "anthropic";

export type AssistantSettings = {
  provider: AssistantSettingsProvider;
  model: string;
  apiKey: string;
};

export type Settings = {
  vaultPath: string;
  tags: TagSetting[];
  colorMode: ColorMode;
  accentColor: string;
  assistant: AssistantSettings;
};
