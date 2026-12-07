"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";

export interface AdminSelectOption {
  value: string;
  label: string;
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
    ? "border-[#EC168C] bg-[#16161C] text-white"
    : "border-[#2B2B36] bg-[#14141A] text-[#E4E4E7] hover:border-[#3F3F50]";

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
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "bg-zinc-500/15 text-zinc-400"
              }`}
            >
              {current.badge}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 opacity-75 transition-transform ${
            open ? "rotate-180 text-[#EC168C]" : ""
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
            className="popover-enter z-[9999] max-h-64 overflow-y-auto rounded-xl border border-[#2B2B36] bg-[#18181F] p-1 shadow-2xl"
          >
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value || "__empty__"}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setOpen(false);
                    if (opt.value !== value) onChange(opt.value);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                    active
                      ? "bg-[#EC168C]/15 font-semibold text-white"
                      : "text-[#D4D4D8] hover:bg-[#23232E] hover:text-white"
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
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-zinc-500/15 text-zinc-400"
                        }`}
                      >
                        {opt.badge}
                      </span>
                    )}
                  </span>
                  {active && (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#EC168C]" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
