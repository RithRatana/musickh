"use client";

import React from "react";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";

export function StudioPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#252D5C]">
      <div className="space-y-1 min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D896FF]">
            {eyebrow}
          </p>
        )}
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#FAFAFA] truncate">
          {title}
        </h1>
        {description && (
          <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function StudioLoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="rounded-xl border border-[#252D5C] bg-[#121733] p-10 flex flex-col items-center justify-center gap-3 text-[#A1A1AA]">
      <Loader2 className="h-6 w-6 animate-spin text-[#B026FF]" aria-hidden="true" />
      <span className="text-xs font-medium">{label}</span>
    </div>
  );
}

export function StudioEmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#252D5C] bg-[#121733]/70 p-10 text-center flex flex-col items-center justify-center gap-3">
      <div className="h-11 w-11 rounded-xl border border-[#252D5C] bg-[#192044] text-[#D896FF] flex items-center justify-center">
        {icon || <Inbox className="h-5 w-5" aria-hidden="true" />}
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-sm font-semibold text-[#FAFAFA]">{title}</h3>
        {description && <p className="text-xs text-[#A1A1AA] leading-relaxed">{description}</p>}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export function StudioErrorState({
  title = "Unable to load data",
  message,
  onRetry,
  retryLabel = "Retry",
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-[#FF2BD6]/35 bg-[#FF2BD6]/15 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-[#FF8CE8] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-[#FAFAFA]">{title}</h3>
          <p className="text-xs text-[#FF8CE8]/80">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-9 items-center justify-center rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/15 px-4 text-xs font-semibold text-[#FF8CE8] hover:bg-[#FF2BD6]/25 transition shrink-0"
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}

export function StudioConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-xl border border-[#252D5C] bg-[#121733] p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-1.5">
          <h3 className="text-base font-bold text-[#FAFAFA]">{title}</h3>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">{description}</p>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="h-9 rounded-lg border border-[#252D5C] bg-[#192044] px-4 text-xs font-medium text-[#FAFAFA] hover:bg-[#252D5C] transition disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`h-9 rounded-lg px-4 text-xs font-semibold text-white transition disabled:opacity-50 ${
              destructive
                ? "bg-[#FF2BD6] hover:bg-[#FF2BD6]"
                : "bg-[#B026FF] hover:bg-[#8A12D6]"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
