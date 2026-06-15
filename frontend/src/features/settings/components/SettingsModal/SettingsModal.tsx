import { useEffect, useState, type FormEvent } from "react";
import { ModalShell } from "../../../../shared/ui/ModalShell/ModalShell";
import type { Settings } from "../../types/settings.types";
import "./SettingsModal.css";

type SettingsModalProps = {
  settings: Settings;
  onClose: () => void;
  onSubmit: (settings: Settings) => Promise<void>;
};

export function SettingsModal({ settings, onClose, onSubmit }: SettingsModalProps) {
  const [vaultPath, setVaultPath] = useState(settings.vaultPath);
  const [colorMode, setColorMode] = useState(settings.colorMode);
  const [tagsText, setTagsText] = useState(settings.tags.map((tag) => `${tag.title} | ${tag.hex}`).join("\n"));

  useEffect(() => {
    setVaultPath(settings.vaultPath);
    setColorMode(settings.colorMode);
    setTagsText(settings.tags.map((tag) => `${tag.title} | ${tag.hex}`).join("\n"));
  }, [settings]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSubmit({
      vaultPath,
      colorMode,
      tags: tagsText
        .split("\n")
        .map((tagLine) => tagLine.trim())
        .filter(Boolean)
        .map((tagLine) => {
          const [title, hex] = tagLine.split("|").map((part) => part.trim());
          return { title, hex };
        })
    });
  }

  return (
    <ModalShell title="Settings" onClose={onClose}>
      <form className="task-form settings-form" onSubmit={handleSubmit}>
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
          <input value={vaultPath} onChange={(event) => setVaultPath(event.target.value)} required />
        </label>
        <label>
          <span>Allowed Tags</span>
          <textarea value={tagsText} onChange={(event) => setTagsText(event.target.value)} rows={6} />
        </label>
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
