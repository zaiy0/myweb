"use client";

import { useDialogLock } from "@/lib/useDialogLock";
import type { ReactNode } from "react";

export function ModalFrame({
  wide = false,
  onClose,
  children,
}: {
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  useDialogLock(true, onClose);

  return (
    <div
      className="pos-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`pos-modal ${wide ? "wide" : ""}`}
        role="dialog"
        aria-modal="true"
      >
        <button
          type="button"
          className="kk-x pos-no-print"
          onClick={onClose}
          aria-label="Tutup"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </button>
        {children}
      </div>
    </div>
  );
}
