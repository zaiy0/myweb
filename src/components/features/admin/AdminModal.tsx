"use client";

import { useEffect, type ReactNode } from "react";

interface AdminModalProps {
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function AdminModal({ wide, onClose, children }: AdminModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="adm-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`adm-dlg${wide ? " wide" : ""}`}>
        <button
          type="button"
          className="adm-x"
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
