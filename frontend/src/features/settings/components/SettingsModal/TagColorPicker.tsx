import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { hexToHsl, hslToHex, normalizeHexColor, type HslColor } from "./tagColor";
import "./TagColorPicker.css";

type TagColorPickerProps = {
  value: string;
  label: string;
  onChange: (value: string) => void;
};

const popoverWidth = 248;
const popoverHeight = 286;

export function TagColorPicker({ value, label, onChange }: TagColorPickerProps) {
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [hexDraft, setHexDraft] = useState(value);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const hsl = hexToHsl(value);
  const hueColor = hslToHex({ hue: hsl.hue, saturation: 100, lightness: 50 });

  useEffect(() => {
    setHexDraft(value);
  }, [value]);

  useEffect(() => {
    if (!anchorRect) return;

    const close = () => {
      setAnchorRect(null);
      setHexDraft(value);
    };
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      close();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const handleResize = () => close();

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [anchorRect, value]);

  function closePicker(): void {
    setAnchorRect(null);
    setHexDraft(value);
  }

  function updateHsl(channel: keyof HslColor, nextValue: number): void {
    onChange(hslToHex({ ...hsl, [channel]: nextValue }));
  }

  function updateHexDraft(nextValue: string): void {
    setHexDraft(nextValue);
    const normalized = normalizeHexColor(nextValue);
    if (normalized) onChange(normalized);
  }

  const left = anchorRect
    ? Math.max(8, Math.min(anchorRect.left, window.innerWidth - popoverWidth - 8))
    : 0;
  const placeAbove = anchorRect ? anchorRect.bottom + popoverHeight + 8 > window.innerHeight : false;
  const top = anchorRect
    ? placeAbove
      ? Math.max(8, anchorRect.top - popoverHeight - 8)
      : anchorRect.bottom + 8
    : 0;

  const popoverStyle = {
    left,
    top,
    "--tag-picker-color": value,
    "--tag-picker-hue": hueColor
  } as CSSProperties;

  return (
    <>
      <button
        ref={triggerRef}
        className="settings-tag-color-trigger"
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchorRect)}
        title={value}
        onClick={(event) => {
          const nextAnchorRect = event.currentTarget.getBoundingClientRect();
          setAnchorRect((current) => current ? null : nextAnchorRect);
        }}
      >
        <span style={{ background: value }} />
      </button>
      {anchorRect ? createPortal(
        <div
          className="tag-color-popover"
          ref={popoverRef}
          role="dialog"
          aria-label={`${label} picker`}
          style={popoverStyle}
        >
          <div className="tag-color-popover-header">
            <strong>Tag color</strong>
            <button type="button" onClick={closePicker} aria-label="Close color picker">&times;</button>
          </div>
          <label className="tag-color-hex-field">
            <span className="tag-color-preview" aria-hidden="true" />
            <span className="sr-only">Hex color</span>
            <input
              value={hexDraft}
              onChange={(event) => updateHexDraft(event.target.value)}
              onBlur={() => setHexDraft(normalizeHexColor(hexDraft) ?? value)}
              maxLength={7}
              spellCheck={false}
              aria-label="Hex color"
            />
          </label>
          <div className="tag-color-controls">
            <label>
              <span>Hue <strong>{Math.round(hsl.hue)}°</strong></span>
              <input
                className="tag-color-hue-range"
                type="range"
                min="0"
                max="359"
                value={hsl.hue}
                onChange={(event) => updateHsl("hue", Number(event.target.value))}
                aria-label="Hue"
              />
            </label>
            <label>
              <span>Saturation <strong>{Math.round(hsl.saturation)}%</strong></span>
              <input
                className="tag-color-saturation-range"
                type="range"
                min="0"
                max="100"
                value={hsl.saturation}
                onChange={(event) => updateHsl("saturation", Number(event.target.value))}
                aria-label="Saturation"
              />
            </label>
            <label>
              <span>Lightness <strong>{Math.round(hsl.lightness)}%</strong></span>
              <input
                className="tag-color-lightness-range"
                type="range"
                min="0"
                max="100"
                value={hsl.lightness}
                onChange={(event) => updateHsl("lightness", Number(event.target.value))}
                aria-label="Lightness"
              />
            </label>
          </div>
        </div>,
        document.body
      ) : null}
    </>
  );
}
