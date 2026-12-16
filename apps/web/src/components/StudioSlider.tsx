"use client";

import React, { useCallback, useRef } from "react";

export type StudioSliderAccent = "purple" | "emerald" | "amber" | "cyan";

export interface StudioSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  onChange: (value: number) => void;
  accent?: StudioSliderAccent;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
}

const ACCENT_MAP: Record<StudioSliderAccent, { fill: string; thumb: string; ring: string }> = {
  purple: {
    fill: "bg-gradient-to-r from-[#7E22CE] to-[#C084FC]",
    thumb: "bg-[#D8B4FE] border-[#9333EA] shadow-[0_0_8px_rgba(168,85,247,0.55)]",
    ring: "focus-visible:ring-[#A855F7]/50",
  },
  emerald: {
    fill: "bg-gradient-to-r from-[#059669] to-[#34D399]",
    thumb: "bg-[#6EE7B7] border-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.5)]",
    ring: "focus-visible:ring-[#10B981]/50",
  },
  amber: {
    fill: "bg-gradient-to-r from-[#D97706] to-[#FBBF24]",
    thumb: "bg-[#FDE68A] border-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.5)]",
    ring: "focus-visible:ring-[#F59E0B]/50",
  },
  cyan: {
    fill: "bg-gradient-to-r from-[#0891B2] to-[#22D3EE]",
    thumb: "bg-[#A5F3FC] border-[#06B6D4] shadow-[0_0_8px_rgba(6,182,212,0.5)]",
    ring: "focus-visible:ring-[#06B6D4]/50",
  },
};

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

function snap(v: number, min: number, max: number, step: number) {
  const s = step > 0 ? step : 0.01;
  const raw = Math.round((v - min) / s) * s + min;
  const fixed = Number(raw.toFixed(6));
  return clamp(fixed, min, max);
}

export function StudioSlider({
  value,
  min,
  max,
  step = 0.01,
  defaultValue,
  onChange,
  accent = "purple",
  ariaLabel,
  className = "",
  disabled = false,
}: StudioSliderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const colors = ACCENT_MAP[accent];
  const pct = max > min ? clamp(((value - min) / (max - min)) * 100, 0, 100) : 0;

  const updateFromClientX = useCallback(
    (clientX: number) => {
      if (disabled || !trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
      onChange(snap(min + ratio * (max - min), min, max, step));
    },
    [disabled, max, min, onChange, step]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateFromClientX(e.clientX);
  };

  const handleDoubleClick = () => {
    if (disabled || defaultValue === undefined) return;
    onChange(snap(defaultValue, min, max, step));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const coarse = step * 5;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onChange(snap(value + step, min, max, step));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onChange(snap(value - step, min, max, step));
    } else if (e.key === "PageUp") {
      e.preventDefault();
      onChange(snap(value + coarse, min, max, step));
    } else if (e.key === "PageDown") {
      e.preventDefault();
      onChange(snap(value - coarse, min, max, step));
    }
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onDoubleClick={handleDoubleClick}
      onKeyDown={handleKeyDown}
      title={defaultValue !== undefined ? "Drag or double-click to reset" : undefined}
      className={`group relative flex h-5 w-full select-none items-center touch-none cursor-pointer outline-none rounded ${colors.ring} focus-visible:ring-2 ${disabled ? "opacity-40 cursor-not-allowed" : ""} ${className}`}
    >
      <div className="relative h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
        <div
          className={`absolute inset-y-0 left-0 rounded-full ${colors.fill}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div
        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-3 rounded-full border transition-transform duration-100 group-hover:scale-115 ${colors.thumb}`}
        style={{ left: `${pct}%` }}
      />
    </div>
  );
}
