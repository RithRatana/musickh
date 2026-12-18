"use client";

import React from "react";
import styles from "./AdminSystemMonitor.module.css";
import { STATE_COLORS, type ServiceState } from "./types";

export function StatusBadge({ state }: { state: ServiceState }) {
  const color = STATE_COLORS[state];
  const toneClass: Record<ServiceState, string> = {
    LIVE: "border-[#10b981]/30 bg-[#10b981]/10 text-[#10b981]",
    STANDBY: "border-[#f59e0b]/30 bg-[#f59e0b]/10 text-[#f59e0b]",
    DEGRADED: "border-[#f97316]/30 bg-[#f97316]/10 text-[#f97316]",
    DOWN: "border-[#ef4444]/30 bg-[#ef4444]/10 text-[#ef4444]",
    UNSET: "border-white/[0.08] bg-white/[0.03] text-[#a1a1aa]",
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.06em] ${toneClass[state]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${state === "LIVE" ? styles.liveDot : ""}`}
        style={{ backgroundColor: color }}
      />
      {state}
    </span>
  );
}
