import { useEffect, useState } from "react";

export type PresenceState = "entering" | "entered" | "exiting";

export function usePresence<T>(value: T | null, duration = 220): { value: T | null; state: PresenceState } {
  const [renderedValue, setRenderedValue] = useState<T | null>(value);
  const [state, setState] = useState<PresenceState>(value === null ? "exiting" : "entering");

  useEffect(() => {
    if (value !== null) {
      setRenderedValue(value);
      setState("entering");
      let secondFrame = 0;
      const firstFrame = window.requestAnimationFrame(() => {
        secondFrame = window.requestAnimationFrame(() => setState("entered"));
      });
      return () => {
        window.cancelAnimationFrame(firstFrame);
        window.cancelAnimationFrame(secondFrame);
      };
    }

    if (renderedValue === null) return;
    setState("exiting");
    const timer = window.setTimeout(() => setRenderedValue(null), duration);
    return () => window.clearTimeout(timer);
  }, [duration, value, renderedValue]);

  return { value: renderedValue, state };
}
