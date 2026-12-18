"use client";

import React, { useMemo } from "react";

interface EqCurvePreviewProps {
  lowDb: number;
  midDb: number;
  highDb: number;
  highpassHz?: number;
  hpfEnabled?: boolean;
  enabled?: boolean;
}

function shelfGainDb(freq: number, cornerFreq: number, gainDb: number, isHigh: boolean): number {
  if (Math.abs(gainDb) < 0.01) return 0;
  const ratio = isHigh ? freq / cornerFreq : cornerFreq / freq;
  const response = 1 / (1 + Math.pow(1 / Math.max(ratio, 0.001), 2));
  return gainDb * response;
}

function peakingGainDb(freq: number, centerFreq: number, q: number, gainDb: number): number {
  if (Math.abs(gainDb) < 0.01) return 0;
  const octaves = Math.log2(freq / centerFreq);
  const bw = 1 / Math.max(0.2, q);
  return gainDb * Math.exp(-(octaves * octaves) / (bw * bw * 0.9));
}

function hpfRollOffDb(freq: number, cutoffHz: number): number {
  if (cutoffHz <= 20) return 0;
  const ratio = freq / cutoffHz;
  if (ratio >= 2) return 0;
  const mag = (ratio * ratio) / Math.sqrt(Math.pow(1 - ratio * ratio, 2) + ratio * ratio);
  return Math.max(-18, 20 * Math.log10(Math.max(mag, 0.01)));
}

export function EqCurvePreview({
  lowDb,
  midDb,
  highDb,
  highpassHz = 20,
  hpfEnabled = false,
  enabled = true,
}: EqCurvePreviewProps) {
  const { linePath, areaPath } = useMemo(() => {
    const width = 232;
    const height = 56;
    const minFreq = 20;
    const maxFreq = 20000;
    const points: Array<[number, number]> = [];
    const steps = 48;

    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const freq = minFreq * Math.pow(maxFreq / minFreq, t);
      const db =
        (enabled
          ? shelfGainDb(freq, 100, lowDb, false) +
            peakingGainDb(freq, 2500, 1.1, midDb) +
            shelfGainDb(freq, 8000, highDb, true)
          : 0) + (hpfEnabled ? hpfRollOffDb(freq, highpassHz) : 0);

      const clampedDb = Math.max(-14, Math.min(14, db));
      const x = t * width;
      const y = height / 2 - (clampedDb / 14) * (height / 2 - 4);
      points.push([x, y]);
    }

    const line = points
      .map(([x, y], idx) => `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
      .join(" ");
    const area = `${line} L${width},${height / 2} L0,${height / 2} Z`;
    return { linePath: line, areaPath: area };
  }, [enabled, highDb, highpassHz, hpfEnabled, lowDb, midDb]);

  return (
    <div className="rounded-md border border-white/[0.06] bg-black/40 p-1">
      <svg viewBox="0 0 232 56" className="h-14 w-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="eqCurveFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0.03" />
          </linearGradient>
        </defs>
        <line x1="0" y1="28" x2="232" y2="28" stroke="rgba(255,255,255,0.12)" strokeDasharray="2 3" />
        <line x1="58" y1="0" x2="58" y2="56" stroke="rgba(255,255,255,0.05)" />
        <line x1="116" y1="0" x2="116" y2="56" stroke="rgba(255,255,255,0.05)" />
        <line x1="174" y1="0" x2="174" y2="56" stroke="rgba(255,255,255,0.05)" />
        <path d={areaPath} fill="url(#eqCurveFill)" />
        <path
          d={linePath}
          fill="none"
          stroke={enabled ? "#c084fc" : "#71717a"}
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
