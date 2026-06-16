export type ToastKind = "success" | "error";

export type Toast = {
  id: number;
  kind: ToastKind;
  message: string;
};

export type Notify = (kind: ToastKind, message: string) => void;

