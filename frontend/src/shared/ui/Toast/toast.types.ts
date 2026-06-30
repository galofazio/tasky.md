export type ToastKind = "success" | "error" | "warning";

export type Toast = {
  id: number;
  kind: ToastKind;
  message: string;
  exiting?: boolean;
};

export type Notify = (kind: ToastKind, message: string) => void;
