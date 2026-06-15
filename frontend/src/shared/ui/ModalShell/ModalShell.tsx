import type { PropsWithChildren } from "react";
import "./ModalShell.css";

type ModalShellProps = PropsWithChildren<{
  title: string;
  onClose: () => void;
}>;

export function ModalShell({ title, onClose, children }: ModalShellProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button onClick={onClose}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
