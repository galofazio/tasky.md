export type TagSetting = {
  title: string;
  hex: string;
};

export type ColorMode = "light" | "dark";

export type AssistantProvider = "lmstudio" | "openai" | "anthropic";

export type AssistantSettings = {
  provider: AssistantProvider;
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
