"use client";

import React, { useImperativeHandle, useRef } from "react";

export interface LedPeakMeterHandle {
  setLevel: (peakLinear: number) => void;
  reset: () => void;
}

const SEGMENTS = 14;

export const LedPeakMeter = React.forwardRef<LedPeakMeterHandle, { compact?: boolean }>(
  function LedPeakMeter({ compact = false }, ref) {
    const segRefs = useRef<(HTMLSpanElement | null)[]>([]);
    const clipRef = useRef<HTMLSpanElement | null>(null);
    const heldPeakRef = useRef(0);

    useImperativeHandle(ref, () => ({
      setLevel(peakLinear: number) {
        const clamped = Math.max(0, Math.min(1.2, peakLinear));
        // Smooth decay for crisp 60fps ballistics
        const smoothed = Math.max(clamped, heldPeakRef.current * 0.84);
        heldPeakRef.current = smoothed;
        const activeCount = Math.round(Math.min(1, smoothed) * SEGMENTS);

        for (let i = 0; i < SEGMENTS; i += 1) {
          const el = segRefs.current[i];
          if (!el) continue;
          const lit = i < activeCount;
          el.style.opacity = lit ? "1" : "0.14";
        }
        if (clipRef.current) {
          if (peakLinear >= 0.98) {
            clipRef.current.style.opacity = "1";
            clipRef.current.dataset.clipped = "1";
          } else if (clipRef.current.dataset.clipped !== "1") {
            clipRef.current.style.opacity = "0.18";
          }
        }
      },
      reset() {
        heldPeakRef.current = 0;
        for (let i = 0; i < SEGMENTS; i += 1) {
          const el = segRefs.current[i];
          if (el) el.style.opacity = "0.14";
        }
        if (clipRef.current) {
          clipRef.current.dataset.clipped = "0";
          clipRef.current.style.opacity = "0.18";
        }
      },
    }));

    return (
      <div
        className={`flex flex-col-reverse items-center gap-[1px] rounded bg-black/50 p-[1.5px] ${
          compact ? "h-16 w-2" : "h-[72px] w-2.5"
        }`}
        aria-hidden="true"
      >
        {Array.from({ length: SEGMENTS }, (_, idx) => {
          const ratio = (idx + 1) / SEGMENTS;
          const bg =
            ratio > 0.85
              ? "#f43f5e"
              : ratio > 0.65
                ? "#fbbf24"
                : "#34d399";
          return (
            <span
              key={idx}
              ref={(el) => {
                segRefs.current[idx] = el;
              }}
              className="w-full flex-1 rounded-[1px] transition-opacity duration-75"
              style={{ backgroundColor: bg, opacity: 0.14 }}
            />
          );
        })}
        <span
          ref={clipRef}
          onClick={(event) => {
            event.stopPropagation();
            if (clipRef.current) {
              clipRef.current.dataset.clipped = "0";
              clipRef.current.style.opacity = "0.18";
            }
          }}
          title="Clip indicator (click to reset)"
          className="h-1.5 w-full shrink-0 cursor-pointer rounded-[1px] bg-rose-500"
          style={{ opacity: 0.18 }}
        />
      </div>
    );
  }
);
