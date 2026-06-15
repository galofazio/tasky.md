export type TagSetting = {
  title: string;
  hex: string;
};

export type ColorMode = "light" | "dark";

export type Settings = {
  vaultPath: string;
  tags: TagSetting[];
  colorMode: ColorMode;
};
