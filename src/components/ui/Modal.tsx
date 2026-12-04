"use client";

import { ReactNode, useEffect } from "react";

interface ModalProps {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** Bottom sheet di ponsel, dialog di tengah pada layar besar. */
export function Modal({ title, isOpen, onClose, children }: ModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        aria-label="Tutup"
        className="absolute inset-0 bg-coffee-900/50"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-3xl bg-cream shadow-xl sm:rounded-3xl"
      >
        <header className="flex items-center justify-between border-b border-latte px-5 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            aria-label="Tutup"
            onClick={onClose}
            className="rounded-full px-2 py-1 text-xl text-coffee-700 hover:bg-coffee-50"
          >
            ×
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
