"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface StudioSelectOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
  icon?: React.ReactNode;
}

export interface StudioSelectProps {
  value: string;
  options: readonly StudioSelectOption[];
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  minMenuWidth?: number;
}

export function StudioSelect({
  value,
  options,
  onChange,
  placeholder = "Select...",
  ariaLabel,
  disabled = false,
  className = "",
  triggerClassName = "",
  minMenuWidth = 220,
}: StudioSelectProps) {
  const [open, setOpen] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [pos, setPos] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const detectTheme = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof document === "undefined") return;
    const inDark =
      Boolean(el.closest(".studio-workspace-dark")) ||
      document.documentElement.classList.contains("dark");
    setIsDark(inDark);
  }, []);

  const computePos = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const rowHeight = options.some((o) => o.description) ? 52 : 38;
    const estimatedHeight = Math.min(options.length * rowHeight + 16, 288);
    const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;
    const width = Math.max(rect.width, minMenuWidth);
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    setPos({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: Math.min(rect.left, maxLeft),
      width,
      openUp,
    });
  }, [minMenuWidth, options]);

  const toggle = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        detectTheme();
        computePos();
        const activeIdx = options.findIndex((o) => o.value === value);
        setHighlightedIndex(activeIdx >= 0 ? activeIdx : 0);
      }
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
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev + 1) % Math.max(1, options.length));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev <= 0 ? Math.max(0, options.length - 1) : prev - 1,
        );
      } else if (e.key === "Enter" && highlightedIndex >= 0 && options[highlightedIndex]) {
        e.preventDefault();
        const chosen = options[highlightedIndex];
        setOpen(false);
        if (chosen.value !== value) onChange(chosen.value);
        triggerRef.current?.focus();
      }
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
  }, [open, computePos, highlightedIndex, options, value, onChange]);

  const current = options.find((o) => o.value === value);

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
        className={`flex w-full items-center justify-between gap-2.5 h-10 rounded-xl studio-input px-3.5 text-xs font-medium transition disabled:opacity-50 ${
          open ? "!border-[#B026FF] ring-2 ring-[#B026FF]/15" : ""
        } ${triggerClassName}`}
      >
        <span className="inline-flex min-w-0 items-center gap-2 truncate">
          {current?.icon && (
            <span className="shrink-0 opacity-80">{current.icon}</span>
          )}
          <span className={`truncate ${current ? "" : "opacity-55"}`}>
            {current ? current.label : placeholder}
          </span>
          {current?.badge && (
            <span className="shrink-0 rounded-md bg-[#B026FF]/12 px-2 py-0.5 text-[10px] font-semibold text-[#B026FF]">
              {current.badge}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-[#B026FF]" : "opacity-65"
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
            className={`popover-enter z-[9999] max-h-72 overflow-y-auto rounded-xl border p-1.5 shadow-2xl backdrop-blur-xl ${
              isDark
                ? "border-[#252D5C] bg-[#16161D]/95 text-[#F4F4F5] shadow-black/60"
                : "border-[#E5E7EB] bg-white/95 text-[#171717] shadow-black/10"
            }`}
          >
            {options.map((opt, idx) => {
              const active = opt.value === value;
              const highlighted = idx === highlightedIndex;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => {
                    setOpen(false);
                    if (opt.value !== value) onChange(opt.value);
                  }}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition ${
                    active
                      ? isDark
                        ? "bg-[#B026FF]/16 text-white font-semibold"
                        : "bg-[#B026FF]/10 text-[#171717] font-semibold"
                      : highlighted
                      ? isDark
                        ? "bg-white/[0.06] text-white"
                        : "bg-[#F5F5F7] text-[#171717]"
                      : isDark
                      ? "text-[#D4D4D8] hover:bg-white/[0.06] hover:text-white"
                      : "text-[#404040] hover:bg-[#F5F5F7] hover:text-[#171717]"
                  }`}
                >
                  <span className="flex min-w-0 items-start gap-2.5">
                    {opt.icon && (
                      <span
                        className={`mt-0.5 shrink-0 ${
                          active
                            ? "text-[#B026FF]"
                            : isDark
                            ? "text-[#A1A1AA]"
                            : "text-[#737373]"
                        }`}
                      >
                        {opt.icon}
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="truncate">{opt.label}</span>
                        {opt.badge && (
                          <span
                            className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                              active
                                ? "bg-[#B026FF]/20 text-[#B026FF]"
                                : isDark
                                ? "bg-white/[0.08] text-[#A1A1AA]"
                                : "bg-[#F3F4F6] text-[#525252]"
                            }`}
                          >
                            {opt.badge}
                          </span>
                        )}
                      </span>
                      {opt.description && (
                        <span
                          className={`mt-0.5 block text-[11px] font-normal ${
                            isDark ? "text-[#A1A1AA]" : "text-[#737373]"
                          }`}
                        >
                          {opt.description}
                        </span>
                      )}
                    </span>
                  </span>
                  {active && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#B026FF]" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
