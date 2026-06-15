import type { ColorMode } from "./color-mode.type.js";
import type { TagSetting } from "./tag-setting.type.js";

export type Settings = {
  vaultPath: string;
  tags: TagSetting[];
  colorMode: ColorMode;
};
