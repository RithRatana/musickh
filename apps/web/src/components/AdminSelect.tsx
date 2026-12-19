"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";

export interface AdminSelectOption {
  value: string;
  label: string;
  group?: string;
  dot?: string;
  pill?: string;
  badge?: string;
  badgeTone?: "ok" | "muted";
}

export interface AdminSelectProps {
  value: string;
  options: readonly AdminSelectOption[];
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
  minMenuWidth?: number;
}

export function AdminSelect({
  value,
  options,
  onChange,
  placeholder = "Select...",
  ariaLabel,
  disabled = false,
  size = "md",
  className = "",
  minMenuWidth = 160,
}: AdminSelectProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const computePos = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(options.length * 34 + 16, 256);
    const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;
    const width = Math.max(rect.width, minMenuWidth);
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    setPos({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: Math.min(rect.left, maxLeft),
      width,
      openUp,
    });
  }, [minMenuWidth, options.length]);

  const toggle = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) computePos();
      return next;
    });
  };

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onScrollOrResize = () => computePos();
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, computePos]);

  const current = options.find((o) => o.value === value);

  const sizeClass =
    size === "xs"
      ? "h-7 rounded-lg px-2.5 text-[11px]"
      : size === "sm"
      ? "h-8 rounded-lg px-2.5 text-xs"
      : size === "lg"
      ? "h-[42px] rounded-xl px-3.5 text-sm"
      : "h-9 rounded-lg px-3 text-xs";

  const toneClass = current?.pill
    ? current.pill
    : open
    ? "border-[var(--vc-border-hover)] bg-[var(--vc-subcard)] text-[var(--vc-text-strong)]"
    : "border-[var(--vc-border)] bg-[var(--vc-card)] text-[var(--vc-text)] hover:border-[var(--vc-border-hover)]";

  return (
    <div className={`relative ${className || "w-full"}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={toggle}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-2 border font-medium whitespace-nowrap transition hover:brightness-110 disabled:opacity-50 ${sizeClass} ${toneClass}`}
      >
        <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
          {current?.dot && (
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${current.dot}`} />
          )}
          <span
            className={`truncate ${
              current ? "" : "text-[#A1A1AA]"
            }`}
          >
            {current ? current.label : placeholder}
          </span>
          {current?.badge && (
            <span
              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold ${
                current.badgeTone === "ok"
                  ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                  : "bg-zinc-500/15 text-zinc-400"
              }`}
            >
              {current.badge}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 opacity-75 transition-transform ${
            open ? "rotate-180 text-[var(--vc-muted)]" : ""
          }`}
        />
      </button>
      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: pos.width,
              transform: pos.openUp ? "translateY(-100%)" : undefined,
            }}
            className="popover-enter z-[9999] max-h-72 overflow-y-auto rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-1 shadow-2xl"
          >
            {options.map((opt, idx) => {
              const active = opt.value === value;
              const prevGroup = idx > 0 ? options[idx - 1].group : undefined;
              const showGroup = Boolean(opt.group && opt.group !== prevGroup);
              return (
                <React.Fragment key={opt.value || "__empty__"}>
                  {showGroup && (
                    <div
                      className={`px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--vc-muted)] ${
                        idx > 0 ? "mt-1.5 border-t border-[var(--vc-border)] pt-2" : "pt-1"
                      }`}
                    >
                      {opt.group}
                    </div>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      setOpen(false);
                      if (opt.value !== value) onChange(opt.value);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                      active
                        ? "bg-[var(--vc-subcard)] font-semibold text-[var(--vc-text-strong)]"
                        : "text-[var(--vc-text)] hover:bg-[var(--vc-hover)] hover:text-[var(--vc-text-strong)]"
                    }`}
                  >
                    <span className="inline-flex min-w-0 items-center gap-2 truncate">
                      {opt.dot && (
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${opt.dot}`}
                        />
                      )}
                      <span className="truncate">{opt.label}</span>
                      {opt.badge && (
                        <span
                          className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold ${
                            opt.badgeTone === "ok"
                              ? "bg-[var(--vc-subcard)] text-[var(--vc-muted)]"
                              : "bg-zinc-500/15 text-zinc-400"
                          }`}
                        >
                          {opt.badge}
                        </span>
                      )}
                    </span>
                    {active && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--vc-text)]" />
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
