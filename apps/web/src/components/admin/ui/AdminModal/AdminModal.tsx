"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import styles from "./AdminModal.module.css";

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
      <div className={styles.header}>
        <div className="min-w-0">
          {eyebrow && <div className={styles.eyebrow}>{eyebrow}</div>}
          <h3 className={`${styles.title} truncate`}>{title}</h3>
          {subtitle && <p className={`${styles.subtitle} truncate`}>{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className={styles.closeBtn}
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className={`${styles.body} space-y-5 studio-scroll`}>{children}</div>

      {footer && <div className={styles.footer}>{footer}</div>}
    </>
  );

  const panelClass = `modal-panel ${styles.panel} ${maxWidthClass}`;

  const adminTheme =
    document.documentElement.getAttribute("data-admin-theme-pref") === "light"
      ? "light"
      : "dark";

  return createPortal(
    <div
      data-admin-shell="true"
      data-admin-theme={adminTheme}
      className={`modal-backdrop ${styles.backdrop}`}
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
