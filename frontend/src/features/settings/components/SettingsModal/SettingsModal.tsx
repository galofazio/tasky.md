import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { feedbackMessages } from "../../../../shared/feedback/messages";
import { ModalShell } from "../../../../shared/ui/ModalShell/ModalShell";
import { usePresence } from "../../../../shared/hooks/usePresence";
import type { AssistantProvider, Settings, TagSetting } from "../../types/settings.types";
import { parseSettingsForm } from "../../utils/settingsValidation";
import { accentColorOptions } from "./accentColors";
import { TagColorPicker } from "./TagColorPicker";
import "./SettingsModal.css";

type SettingsModalProps = {
  settings: Settings;
  onClose: () => void;
  onSubmit: (settings: Settings) => Promise<void>;
  onValidationError: (message: string) => void;
  onNotice: (message: string) => void;
};

const availableAssistantProvider: AssistantProvider = "openai";
const defaultNewTagColor = "#B8D8BA";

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

type SettingsSelectProps = {
  id: "provider" | "model";
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  isOpen: boolean;
  onToggle: () => void;
  onChange: (value: string) => void;
};

function SettingsSelect({ id, label, value, options, isOpen, onToggle, onChange }: SettingsSelectProps) {
  const selectedLabel = options.find((option) => option.value === value)?.label ?? value;
  const menuPresence = usePresence(isOpen ? true : null, 200);

  return (
    <div className="settings-select">
      <button
        type="button"
        className="settings-select-button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={onToggle}
      >
        <span>{selectedLabel}</span>
        <span className="settings-select-chevron" aria-hidden="true" />
      </button>
      {menuPresence.value ? (
        <div className="settings-select-menu" data-presence={menuPresence.state} role="listbox" aria-label={label}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              className={option.value === value ? "active" : ""}
              role="option"
              aria-selected={option.value === value}
              onClick={() => onChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function SettingsTitleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 8.25a3.75 3.75 0 1 1 0 7.5 3.75 3.75 0 0 1 0-7.5Z" />
      <path d="M19.4 15a1.8 1.8 0 0 0 .36 1.98l.04.04a2.1 2.1 0 0 1-2.97 2.97l-.04-.04a1.8 1.8 0 0 0-1.98-.36 1.8 1.8 0 0 0-1.06 1.64v.12a2.1 2.1 0 0 1-4.2 0v-.07a1.8 1.8 0 0 0-1.18-1.68 1.8 1.8 0 0 0-1.98.36l-.04.04a2.1 2.1 0 1 1-2.97-2.97l.04-.04A1.8 1.8 0 0 0 3.78 15a1.8 1.8 0 0 0-1.64-1.06H2.1a2.1 2.1 0 0 1 0-4.2h.04a1.8 1.8 0 0 0 1.64-1.06 1.8 1.8 0 0 0-.36-1.98l-.04-.04a2.1 2.1 0 0 1 2.97-2.97l.04.04a1.8 1.8 0 0 0 1.98.36h.02A1.8 1.8 0 0 0 9.55 2.4v-.05a2.1 2.1 0 0 1 4.2 0v.05a1.8 1.8 0 0 0 1.06 1.64 1.8 1.8 0 0 0 1.98-.36l.04-.04a2.1 2.1 0 1 1 2.97 2.97l-.04.04a1.8 1.8 0 0 0-.36 1.98v.02a1.8 1.8 0 0 0 1.64 1.06h.11a2.1 2.1 0 0 1 0 4.2h-.11A1.8 1.8 0 0 0 19.4 15Z" />
    </svg>
  );
}

function AppSectionIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.5 5.5h15v13h-15z" />
      <path d="M8 9h4.5M8 12h8M8 15h5.5" />
    </svg>
  );
}

function AssistantSectionIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.8L12 18l-1.8-5.4-5.7-1.8L10.2 9 12 3.5Z" />
      <path d="M18.5 16.5 19.2 19l2.3.7-2.3.8-.7 2.2-.8-2.2-2.2-.8 2.2-.7.8-2.5Z" />
    </svg>
  );
}

export function SettingsModal({ settings, onClose, onSubmit, onValidationError, onNotice }: SettingsModalProps) {
  const [vaultPath, setVaultPath] = useState(settings.vaultPath);
  const [colorMode, setColorMode] = useState(settings.colorMode);
  const [accentColor, setAccentColor] = useState(settings.accentColor);
  const [tags, setTags] = useState<TagSetting[]>(settings.tags);
  const [assistantProvider, setAssistantProvider] = useState<AssistantProvider>(availableAssistantProvider);
  const [assistantModel, setAssistantModel] = useState(getOpenAiModel(settings));
  const [assistantApiKey, setAssistantApiKey] = useState(settings.assistant.apiKey);
  const [openSelect, setOpenSelect] = useState<"provider" | "model" | null>(null);

  useEffect(() => {
    setVaultPath(settings.vaultPath);
    setColorMode(settings.colorMode);
    setAccentColor(settings.accentColor);
    setTags(settings.tags);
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

  function updateTag(index: number, updates: Partial<TagSetting>): void {
    setTags((currentTags) => currentTags.map((tag, tagIndex) => tagIndex === index ? { ...tag, ...updates } : tag));
  }

  function deleteTag(index: number): void {
    setTags((currentTags) => currentTags.filter((_, tagIndex) => tagIndex !== index));
  }

  function addTag(): void {
    setTags((currentTags) => [...currentTags, { title: "", hex: defaultNewTagColor }]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const tagsText = tags.map((tag) => `${tag.title} | ${tag.hex}`).join("\n");
    const result = parseSettingsForm(vaultPath, colorMode, accentColor, tagsText, assistantProvider, assistantModel, assistantApiKey);
    if (result.error) {
      onValidationError(result.error);
      return;
    }
    await onSubmit(result.settings);
  }

  return (
    <ModalShell title="Settings" titleIcon={<SettingsTitleIcon />} onClose={onClose}>
      <form className="settings-form" onSubmit={handleSubmit}>
        <div className="settings-columns">
          <section className="settings-column" aria-labelledby="settings-app-title">
            <div className="settings-section-header">
              <span className="settings-section-icon" aria-hidden="true">
                <AppSectionIcon />
              </span>
              <div>
                <span className="settings-section-kicker">Workspace</span>
                <h3 id="settings-app-title">App</h3>
              </div>
            </div>
            <label className="settings-field">
              <span className="settings-label">Color mode</span>
              <div className="settings-mode-toggle">
                <button type="button" className={colorMode === "light" ? "active" : ""} onClick={() => setColorMode("light")}>
                  Light
                </button>
                <button type="button" className={colorMode === "dark" ? "active" : ""} onClick={() => setColorMode("dark")}>
                  Dark
                </button>
              </div>
            </label>
            <div className="settings-field">
              <span className="settings-label">Accent color</span>
              <div className="settings-accent-palette" role="group" aria-label="Accent color">
                {accentColorOptions.map((option) => (
                  <button
                    key={option.hex}
                    type="button"
                    className={accentColor.toUpperCase() === option.hex ? "active" : ""}
                    style={{ "--accent-option": option.hex } as CSSProperties}
                    aria-label={`${option.name} (${option.hex})`}
                    aria-pressed={accentColor.toUpperCase() === option.hex}
                    title={`${option.name} ${option.hex}`}
                    onClick={() => setAccentColor(option.hex)}
                  />
                ))}
              </div>
            </div>
            <label className="settings-field">
              <span className="settings-label">Vault path</span>
              <input value={vaultPath} onChange={(event) => setVaultPath(event.target.value)} />
            </label>
            <div className="settings-field settings-tags-field">
              <span className="settings-label">Allowed tags</span>
              <div className="settings-tags-editor">
                <div className="settings-tags-list" role="list" aria-label="Allowed tags">
                  {tags.length ? tags.map((tag, index) => (
                    <div className="settings-tag-row" role="listitem" key={index}>
                      <input
                        className="settings-tag-title-input"
                        value={tag.title}
                        onChange={(event) => updateTag(index, { title: event.target.value })}
                        aria-label={`Tag ${index + 1} name`}
                        placeholder="Tag name"
                      />
                      <TagColorPicker
                        value={tag.hex}
                        onChange={(hex) => updateTag(index, { hex })}
                        label={`Tag ${index + 1} color`}
                      />
                      <button
                        className="settings-tag-delete-button"
                        type="button"
                        onClick={() => deleteTag(index)}
                        aria-label={`Delete ${tag.title || `tag ${index + 1}`}`}
                      >
                        &times;
                      </button>
                    </div>
                  )) : <p className="settings-tags-empty">No tags yet.</p>}
                </div>
                <button className="settings-add-tag-button" type="button" onClick={addTag}>
                  <span aria-hidden="true">+</span>
                  Add tag
                </button>
              </div>
            </div>
          </section>

          <section className="settings-column" aria-labelledby="settings-assistant-title">
            <div className="settings-section-header">
              <span className="settings-section-icon" aria-hidden="true">
                <AssistantSectionIcon />
              </span>
              <div>
                <span className="settings-section-kicker">AI</span>
                <h3 id="settings-assistant-title">Assistant</h3>
              </div>
            </div>
            <label className="settings-field">
              <span className="settings-label">Provider</span>
              <SettingsSelect
                id="provider"
                label="Provider"
                value={assistantProvider}
                options={Object.entries(providerLabels).map(([provider, label]) => ({ value: provider, label }))}
                isOpen={openSelect === "provider"}
                onToggle={() => setOpenSelect((current) => current === "provider" ? null : "provider")}
                onChange={(value) => {
                  handleAssistantProviderChange(value as AssistantProvider);
                  setOpenSelect(null);
                }}
              />
            </label>
            <label className="settings-field">
              <span className="settings-label">Model</span>
              <SettingsSelect
                id="model"
                label="Model"
                value={assistantModel}
                options={getModelOptions(assistantProvider, assistantModel).map((model) => ({ value: model, label: model }))}
                isOpen={openSelect === "model"}
                onToggle={() => setOpenSelect((current) => current === "model" ? null : "model")}
                onChange={(value) => {
                  setAssistantModel(value);
                  setOpenSelect(null);
                }}
              />
            </label>
            <label className="settings-field">
              <span className="settings-label">API key</span>
              <input
                type="password"
                value={assistantApiKey}
                onChange={(event) => setAssistantApiKey(event.target.value)}
                autoComplete="off"
              />
            </label>
          </section>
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
