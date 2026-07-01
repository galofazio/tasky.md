import { useCallback, useRef, type RefCallback } from "react";

type Size = { width: number; height: number };

export function useResizeAnimation<T extends HTMLElement>(duration = 300): RefCallback<T> {
  const observerRef = useRef<ResizeObserver | null>(null);
  const animationRef = useRef<Animation | null>(null);

  return useCallback((element: T | null) => {
    observerRef.current?.disconnect();
    animationRef.current?.cancel();
    observerRef.current = null;
    animationRef.current = null;
    if (!element || typeof ResizeObserver === "undefined") return;

    let previousSize: Size | null = null;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const nextSize = { width, height };
      if (!previousSize) {
        previousSize = nextSize;
        return;
      }

      const widthChanged = Math.abs(previousSize.width - width) > 0.5;
      const heightChanged = Math.abs(previousSize.height - height) > 0.5;
      if ((widthChanged || heightChanged) && width > 0 && height > 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        animationRef.current?.cancel();
        animationRef.current = element.animate(
          [
            { transform: `scale(${previousSize.width / width}, ${previousSize.height / height})` },
            { transform: "scale(1, 1)" }
          ],
          { duration, easing: "cubic-bezier(0.2, 0, 0, 1)" }
        );
      }
      previousSize = nextSize;
    });

    observer.observe(element);
    observerRef.current = observer;
  }, [duration]);
}
