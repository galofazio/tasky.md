import { useCallback, useEffect, useState } from "react";
import { settingsApi } from "../api/settingsApi";
import type { Settings } from "../types/settings.types";
import type { Notify } from "../../../shared/ui/Toast/toast.types";
import { feedbackMessages } from "../../../shared/feedback/messages";

const DEFAULT_ACCENT_COLOR = "#2F8F69";

function withAccentColor(settings: Settings): Settings {
  return {
    ...settings,
    accentColor: settings.accentColor || DEFAULT_ACCENT_COLOR
  };
}

const initialSettings: Settings = {
  vaultPath: "",
  colorMode: "dark",
  accentColor: DEFAULT_ACCENT_COLOR,
  assistant: {
    provider: "lmstudio",
    model: "qwen3-coder-30b",
    apiKey: "lm-studio"
  },
  tags: []
};

export function useSettingsWorkspace(notify: Notify) {
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshSettings = useCallback(async () => {
    setSettings(withAccentColor(await settingsApi.getSettings()));
  }, []);

  useEffect(() => {
    void refreshSettings()
      .catch((caughtError: unknown) => {
        setError(caughtError instanceof Error ? caughtError.message : "Request failed");
      })
      .finally(() => setLoading(false));
  }, [refreshSettings]);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.colorMode;
  }, [settings.colorMode]);

  useEffect(() => {
    document.documentElement.style.setProperty("--nav-accent", settings.accentColor);
    document.documentElement.style.setProperty("--nav-accent-bright", settings.accentColor);
  }, [settings.accentColor]);

  async function handleSaveSettings(nextSettings: Settings): Promise<void> {
    try {
      const previousVaultPath = settings.vaultPath.trim();
      const updatedSettings = withAccentColor(await settingsApi.updateSettings(nextSettings));
      const didChangeVaultPath = previousVaultPath !== updatedSettings.vaultPath.trim();
      setShowSettings(false);
      setSettings(updatedSettings);
      notify("success", feedbackMessages.settingsSaved);
      if (didChangeVaultPath) {
        notify("warning", feedbackMessages.vaultChanged);
      }
    } catch {
      notify("error", feedbackMessages.requestFailed);
    }
  }

  function getTagColor(tagTitle?: string): string | undefined {
    const normalizedTagTitle = tagTitle?.trim().toLowerCase();
    return normalizedTagTitle
      ? settings.tags.find((tag) => tag.title.trim().toLowerCase() === normalizedTagTitle)?.hex
      : undefined;
  }

  return {
    settings,
    showSettings,
    setShowSettings,
    loading,
    error,
    handleSaveSettings,
    getTagColor
  };
}
