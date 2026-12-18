"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface StudioSelectOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface StudioSelectProps {
  label?: string;
  value: string;
  options: readonly StudioSelectOption[];
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  icon?: React.ReactNode;
  className?: string;
  triggerClassName?: string;
  minMenuWidth?: number;
  align?: "left" | "right";
}

export function StudioSelect({
  label,
  value,
  options,
  onChange,
  placeholder = "Select...",
  ariaLabel,
  disabled = false,
  icon,
  className = "",
  triggerClassName = "",
  minMenuWidth = 220,
  align = "left",
}: StudioSelectProps) {
  const [open, setOpen] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [pos, setPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
    openUp: boolean;
  } | null>(null);

  const id = useId();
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
    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const maxHeight = Math.max(96, Math.min(260, spaceBelow));
    const width = minMenuWidth > 0 ? Math.max(rect.width, minMenuWidth) : rect.width;
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    const rawLeft = align === "right" ? rect.right - width : rect.left;
    setPos({
      top: rect.bottom + 5,
      bottom: undefined,
      left: Math.max(8, Math.min(rawLeft, maxLeft)),
      width,
      maxHeight,
      openUp: false,
    });
  }, [minMenuWidth, align]);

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
        if (!chosen.disabled) {
          setOpen(false);
          if (chosen.value !== value) onChange(chosen.value);
          triggerRef.current?.focus();
        }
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
  const leadingIcon = current?.icon || icon;

  return (
    <div className={`relative ${className || "w-full"}`}>
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-[#B8B3D1] mb-1.5">
          {label}
        </label>
      )}
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={toggle}
        aria-label={ariaLabel || label}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-2.5 h-[42px] rounded-lg border border-white/[0.10] bg-[#090D1F] px-3.5 text-xs font-medium text-[#F5F3FF] hover:border-white/[0.20] hover:bg-white/[0.03] transition disabled:opacity-50 ${
          open ? "!border-[#A855F7]/40 ring-1 ring-[#A855F7]/15" : ""
        } ${triggerClassName}`}
      >
        <span className="inline-flex min-w-0 items-center gap-2 truncate">
          {leadingIcon && (
            <span className="shrink-0 text-[#C084FC]">{leadingIcon}</span>
          )}
          <span className={`truncate ${current ? "text-[#F5F3FF]" : "text-[#7D779E]"}`}>
            {current ? current.label : placeholder}
          </span>
          {current?.badge && (
            <span className="shrink-0 rounded-full bg-[#9333EA]/20 border border-[#A855F7]/35 px-2 py-0.5 text-[10px] font-semibold text-[#E9D5FF]">
              {current.badge}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-[#EC4899]" : "text-[#9D97BC]"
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
              bottom: pos.bottom,
              left: pos.left,
              width: pos.width,
              maxHeight: pos.maxHeight,
            }}
            className={`popover-enter z-[9999] overflow-y-auto studio-scroll rounded-lg border p-1.5 shadow-2xl backdrop-blur-xl ${
              isDark
                ? "border-white/[0.10] bg-[#0B0F20]/95 text-[#F5F3FF] shadow-black/60"
                : "border-[#E5E7EB] bg-white/95 text-[#171717] shadow-black/10"
            }`}
          >
            {options.length === 0 ? (
              <div className="px-3 py-2 text-xs text-[#9D97BC]">{placeholder}</div>
            ) : (
              options.map((opt, idx) => {
                const active = opt.value === value;
                const highlighted = idx === highlightedIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={active}
                    disabled={opt.disabled}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => {
                      if (opt.disabled) return;
                      setOpen(false);
                      if (opt.value !== value) onChange(opt.value);
                    }}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[11px] transition-colors disabled:opacity-45 ${
                      active
                        ? isDark
                          ? "bg-[#9333EA]/10 text-[#F5F3FF] font-semibold"
                          : "bg-[#B026FF]/10 text-[#171717] font-semibold"
                        : highlighted
                        ? isDark
                          ? "bg-white/[0.03] text-white"
                          : "bg-[#F5F5F7] text-[#171717]"
                        : isDark
                        ? "text-[#D4D4D8] hover:bg-white/[0.03] hover:text-white"
                        : "text-[#404040] hover:bg-[#F5F5F7] hover:text-[#171717]"
                    }`}
                  >
                    <span className="flex min-w-0 items-start gap-2.5">
                      {opt.icon && (
                        <span
                          className={`mt-0.5 shrink-0 ${
                            active
                              ? "text-[#E879F9]"
                              : isDark
                              ? "text-[#A855F7]"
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
                              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                active
                                  ? "bg-[#9333EA]/25 text-[#F5D0FE]"
                                  : isDark
                                  ? "bg-white/[0.08] text-[#C4B5FD]"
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
                              isDark ? "text-[#9D97BC]" : "text-[#737373]"
                            }`}
                          >
                            {opt.description}
                          </span>
                        )}
                      </span>
                    </span>
                    {active && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#EC4899]" />
                    )}
                  </button>
                );
              })
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

interface StudioAccordionProps {
  title: string;
  summary?: string;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  compact?: boolean;
  children: React.ReactNode;
}

export function StudioAccordion({
  title,
  summary,
  icon,
  defaultOpen = false,
  compact = false,
  children,
}: StudioAccordionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      className={`rounded-lg border transition-colors ${
        open
          ? "border-[#A855F7]/40 bg-[#121733]"
          : "border-white/[0.08] bg-[#080B18]/75 hover:border-[#A855F7]/35"
      }`}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between text-left rounded-lg hover:bg-[#192044]/40 transition ${
          compact ? "px-3 py-2 gap-2 text-xs" : "px-3.5 py-2.5 gap-3"
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {icon && <span className="text-[#C084FC] shrink-0">{icon}</span>}
          <span className="text-xs font-semibold text-[#F5F3FF] truncate">{title}</span>
        </span>
        <span className="flex items-center gap-2 shrink-0">
          {summary && (
            <span className="rounded-md bg-[#9333EA]/15 border border-[#A855F7]/30 px-2 py-0.5 text-[11px] font-medium text-[#D8B4FE] max-w-[160px] truncate">
              {summary}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-150 ${
              open ? "rotate-180 text-[#EC4899]" : "text-[#9D97BC]"
            }`}
          />
        </span>
      </button>
      {open && (
        <div
          className={`border-t border-white/[0.06] ${
            compact ? "px-3 pb-3 pt-2 space-y-2" : "px-3.5 pb-3.5 pt-1"
          }`}
        >
          {children}
        </div>
      )}
    </div>
  );
}
