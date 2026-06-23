import { useEffect, useState, type FormEvent } from "react";
import { feedbackMessages } from "../../../../shared/feedback/messages";
import { ModalShell } from "../../../../shared/ui/ModalShell/ModalShell";
import type { AssistantProvider, Settings } from "../../types/settings.types";
import { parseSettingsForm } from "../../utils/settingsValidation";
import "./SettingsModal.css";

type SettingsModalProps = {
  settings: Settings;
  onClose: () => void;
  onSubmit: (settings: Settings) => Promise<void>;
  onValidationError: (message: string) => void;
  onNotice: (message: string) => void;
};

const availableAssistantProvider: AssistantProvider = "openai";

const modelOptionsByProvider: Record<AssistantProvider, string[]> = {
  lmstudio: ["qwen3-coder-30b"],
  openai: ["gpt-4.1-mini", "gpt-4o-mini"],
  anthropic: ["claude-sonnet-4-6"]
};

const providerLabels: Record<AssistantProvider, string> = {
  lmstudio: "LM Studio",
  openai: "OpenAI",
  anthropic: "Anthropic"
};

function getModelOptions(provider: AssistantProvider, selectedModel: string): string[] {
  const providerOptions = modelOptionsByProvider[provider];
  return selectedModel && !providerOptions.includes(selectedModel) ? [selectedModel, ...providerOptions] : providerOptions;
}

function getOpenAiModel(settings: Settings): string {
  return settings.assistant.provider === availableAssistantProvider
    ? settings.assistant.model
    : modelOptionsByProvider[availableAssistantProvider][0];
}

export function SettingsModal({ settings, onClose, onSubmit, onValidationError, onNotice }: SettingsModalProps) {
  const [vaultPath, setVaultPath] = useState(settings.vaultPath);
  const [colorMode, setColorMode] = useState(settings.colorMode);
  const [tagsText, setTagsText] = useState(settings.tags.map((tag) => `${tag.title} | ${tag.hex}`).join("\n"));
  const [assistantProvider, setAssistantProvider] = useState<AssistantProvider>(availableAssistantProvider);
  const [assistantModel, setAssistantModel] = useState(getOpenAiModel(settings));
  const [assistantApiKey, setAssistantApiKey] = useState(settings.assistant.apiKey);

  useEffect(() => {
    setVaultPath(settings.vaultPath);
    setColorMode(settings.colorMode);
    setTagsText(settings.tags.map((tag) => `${tag.title} | ${tag.hex}`).join("\n"));
    setAssistantProvider(availableAssistantProvider);
    setAssistantModel(getOpenAiModel(settings));
    setAssistantApiKey(settings.assistant.apiKey);
  }, [settings]);

  function handleAssistantProviderChange(nextProvider: AssistantProvider): void {
    if (nextProvider !== availableAssistantProvider) {
      setAssistantProvider(availableAssistantProvider);
      setAssistantModel((currentModel) =>
        modelOptionsByProvider[availableAssistantProvider].includes(currentModel)
          ? currentModel
          : modelOptionsByProvider[availableAssistantProvider][0]
      );
      onNotice(feedbackMessages.assistantProviderLocked);
      return;
    }

    setAssistantProvider(nextProvider);
    if (!modelOptionsByProvider[nextProvider].includes(assistantModel)) {
      setAssistantModel(modelOptionsByProvider[nextProvider][0]);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = parseSettingsForm(vaultPath, colorMode, tagsText, assistantProvider, assistantModel, assistantApiKey);
    if (result.error) {
      onValidationError(result.error);
      return;
    }
    await onSubmit(result.settings);
  }

  return (
    <ModalShell title="Settings" onClose={onClose}>
      <form className="task-form settings-form" onSubmit={handleSubmit}>
        <div className="settings-columns">
          <div className="settings-column">
            <h3>App</h3>
            <label>
              <span>Color Mode</span>
              <div className="settings-mode-toggle">
                <button type="button" className={colorMode === "light" ? "active" : ""} onClick={() => setColorMode("light")}>
                  Light
                </button>
                <button type="button" className={colorMode === "dark" ? "active" : ""} onClick={() => setColorMode("dark")}>
                  Dark
                </button>
              </div>
            </label>
            <label>
              <span>Vault Path</span>
              <input value={vaultPath} onChange={(event) => setVaultPath(event.target.value)} />
            </label>
            <label>
              <span>Allowed Tags</span>
              <textarea value={tagsText} onChange={(event) => setTagsText(event.target.value)} rows={6} />
            </label>
          </div>

          <div className="settings-column">
            <h3>Assistant</h3>
            <label>
              <span>Provider</span>
              <select
                value={assistantProvider}
                onChange={(event) => handleAssistantProviderChange(event.target.value as AssistantProvider)}
              >
                {Object.entries(providerLabels).map(([provider, label]) => (
                  <option key={provider} value={provider}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Model</span>
              <select value={assistantModel} onChange={(event) => setAssistantModel(event.target.value)}>
                {getModelOptions(assistantProvider, assistantModel).map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>API Key</span>
              <input
                type="password"
                value={assistantApiKey}
                onChange={(event) => setAssistantApiKey(event.target.value)}
                autoComplete="off"
              />
            </label>
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="secondary-button transparent-action-button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-button">
            Save Settings
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
