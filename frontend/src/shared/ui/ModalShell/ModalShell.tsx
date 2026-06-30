import type { PropsWithChildren, ReactNode } from "react";
import "./ModalShell.css";

type ModalShellProps = PropsWithChildren<{
  title: string;
  titleIcon?: ReactNode;
  onClose: () => void;
}>;

export function ModalShell({ title, titleIcon, onClose, children }: ModalShellProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2>
            {titleIcon ? <span className="modal-title-icon">{titleIcon}</span> : null}
            {title}
          </h2>
          <button type="button" aria-label="Close" onClick={onClose}>
            {"\u00d7"}
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
