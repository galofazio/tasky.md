import { useCallback, useRef, useState } from "react";
import type { Notify, Toast } from "./toast.types";

export function useToasts(): { toasts: Toast[]; notify: Notify; dismissToast: (id: number) => void } {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const dismissingIds = useRef(new Set<number>());

  const dismissToast = useCallback((id: number) => {
    if (dismissingIds.current.has(id)) return;
    dismissingIds.current.add(id);
    setToasts((current) => current.map((toast) => toast.id === id ? { ...toast, exiting: true } : toast));
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
      dismissingIds.current.delete(id);
    }, 180);
  }, []);

  const notify = useCallback<Notify>(
    (kind, message) => {
      const id = nextId.current;
      nextId.current += 1;
      setToasts((current) => [...current, { id, kind, message }]);
      window.setTimeout(() => dismissToast(id), 3200);
    },
    [dismissToast]
  );

  return { toasts, notify, dismissToast };
}
