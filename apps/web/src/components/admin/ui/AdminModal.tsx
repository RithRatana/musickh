"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
  onSubmit?: (e: React.FormEvent) => void;
}

/**
 * Standard Enterprise Admin Popup Modal.
 * - Portal-rendered to document.body so parent transforms never clip it.
 * - Strictly constrained to min(85dvh, 740px) with sticky header & footer.
 * - Supports ESC key and backdrop click dismissal.
 */
export function AdminModal({
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  maxWidthClass = "max-w-3xl",
  footer,
  children,
  onSubmit,
}: AdminModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const content = (
    <>
      <div className="shrink-0 flex items-center justify-between gap-3 border-b border-[#2B2B36] px-6 py-4">
        <div className="min-w-0">
          {eyebrow && (
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#EC168C]">
              {eyebrow}
            </div>
          )}
          <h3 className="text-base font-bold text-white mt-0.5 truncate">{title}</h3>
          {subtitle && <p className="text-xs text-zinc-400 mt-0.5 truncate">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-6 space-y-5 studio-scroll">
        {children}
      </div>

      {footer && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-[#2B2B36] bg-[#101015] px-6 py-3.5">
          {footer}
        </div>
      )}
    </>
  );

  const panelClass = `modal-panel flex w-full ${maxWidthClass} flex-col overflow-hidden rounded-xl border border-[#2B2B36] bg-[#14141A] text-zinc-100 shadow-2xl`;

  return createPortal(
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {onSubmit ? (
        <form
          onSubmit={onSubmit}
          role="dialog"
          aria-modal="true"
          style={{ maxHeight: "min(85dvh, 740px)" }}
          className={panelClass}
        >
          {content}
        </form>
      ) : (
        <div
          role="dialog"
          aria-modal="true"
          style={{ maxHeight: "min(85dvh, 740px)" }}
          className={panelClass}
        >
          {content}
        </div>
      )}
    </div>,
    document.body
  );
}
