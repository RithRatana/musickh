"use client";

import React from "react";
import { StatusBadge } from "./StatusBadge";
import { displayNum, STATE_COLORS, type ServiceItem, type SparklineSeries } from "./types";

function CircularGauge({
  label,
  valueText,
  subText,
  percent,
  strokeColor,
}: {
  label: string;
  valueText: string;
  subText?: string;
  percent: number | null;
  strokeColor: string;
}) {
  const r = 22;
  const circumference = 2 * Math.PI * r;
  const clamped = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0f0f10] px-3.5 py-3">
      <div className="min-w-0">
        <div className="text-[11px] font-medium text-[#71717a]">{label}</div>
        <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#ededed]">
          {valueText}
        </div>
        {subText && <div className="mt-0.5 truncate font-mono text-[10px] text-[#52525b]">{subText}</div>}
      </div>
      <svg width={54} height={54} viewBox="0 0 54 54" className="shrink-0 -rotate-90" aria-hidden="true">
        <circle
          cx={27}
          cy={27}
          r={r}
          fill="none"
          stroke={percent === null ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.08)"}
          strokeWidth={4}
          strokeDasharray={percent === null ? "4 4" : undefined}
        />
        {percent !== null && (
          <circle
            cx={27}
            cy={27}
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-300"
          />
        )}
      </svg>
    </div>
  );
}

function buildSparklinePoints(values: number[], width: number, height: number): string {
  if (values.length === 0) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  return values
    .map((val, idx) => {
      const x = values.length === 1 ? width : (idx / (values.length - 1)) * width;
      const y = height - 4 - ((val - min) / span) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function formatUptime(seconds: number | null): string {
  if (seconds === null) return "UNSET";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(0, Math.floor(seconds))}s`;
}

export function LatencyResourcesView({
  cpuLoadPercent,
  loadAvg,
  cpuCount,
  diskPercent,
  ramPercent,
  uptimeSeconds,
  javaRuntime,
  sparklines,
  probedServices,
  onSelect,
  t,
}: {
  cpuLoadPercent: number | null;
  loadAvg: number | null;
  cpuCount: number | null;
  diskPercent: number | null;
  ramPercent: number | null;
  uptimeSeconds: number | null;
  javaRuntime: string;
  sparklines: SparklineSeries[];
  probedServices: ServiceItem[];
  onSelect: (id: string) => void;
  t: (key: string) => string;
}) {
  const ranked = [...probedServices]
    .filter((item) => item.latencyMs !== null)
    .sort((a, b) => (a.latencyMs ?? Infinity) - (b.latencyMs ?? Infinity));
  const maxLatency = Math.max(1, ...ranked.map((item) => item.latencyMs ?? 0));

  return (
    <div className="flex h-full min-h-0 flex-col gap-3.5 p-4">
      {/* Top 4 Circular KPI Gauges */}
      <div className="grid shrink-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <CircularGauge
          label={t("serverStatus.latency.cpuLoad")}
          valueText={loadAvg === null || cpuCount === null ? "UNSET" : `${displayNum(loadAvg, 2)} / ${displayNum(cpuCount, 0)}`}
          subText={cpuLoadPercent === null ? "UNSET" : `${displayNum(cpuLoadPercent, 0)}% · Contabo VPS`}
          percent={cpuLoadPercent}
          strokeColor={cpuLoadPercent !== null && cpuLoadPercent > 80 ? "#f97316" : "#10b981"}
        />
        <CircularGauge
          label={t("serverStatus.latency.diskUsage")}
          valueText={diskPercent === null ? "UNSET" : `${displayNum(diskPercent, 1)}%`}
          subText={diskPercent === null ? "UNSET" : "Root filesystem"}
          percent={diskPercent}
          strokeColor={diskPercent !== null && diskPercent > 85 ? "#f97316" : "#ededed"}
        />
        <CircularGauge
          label={t("serverStatus.latency.ram")}
          valueText={ramPercent === null ? "UNSET" : `${displayNum(ramPercent, 1)}%`}
          subText={javaRuntime ? `Java ${javaRuntime}` : "UNSET"}
          percent={ramPercent}
          strokeColor={ramPercent !== null && ramPercent > 85 ? "#f59e0b" : "#10b981"}
        />
        <CircularGauge
          label={t("serverStatus.latency.hostUptime")}
          valueText={formatUptime(uptimeSeconds)}
          subText={uptimeSeconds === null ? "UNSET" : `${displayNum(uptimeSeconds, 0)} s`}
          percent={uptimeSeconds === null ? null : 100}
          strokeColor="#10b981"
        />
      </div>

      {/* Bottom Split: Live Rolling Sparklines + Latency Ranking Bars */}
      <div className="grid min-h-0 flex-1 gap-3.5 lg:grid-cols-2">
        {/* Left: Live Rolling Sparklines (max 24 real samples) */}
        <section className="flex min-h-0 flex-col rounded-lg border border-white/[0.08] bg-[#050505]">
          <div className="shrink-0 border-b border-white/[0.08] px-3.5 py-2.5">
            <h2 className="text-xs font-semibold text-[#ededed]">{t("serverStatus.latency.sparklineTitle")}</h2>
            <p className="mt-0.5 text-[11px] text-[#71717a]">{t("serverStatus.latency.sparklineSubtitle")}</p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {sparklines.length === 0 ? (
              <div className="flex h-full min-h-[160px] items-center justify-center rounded-lg border border-dashed border-white/[0.08] bg-[#0f0f10] p-4 text-xs text-[#71717a]">
                {t("serverStatus.latency.waitingPolls")}
              </div>
            ) : (
              <div className="space-y-2">
                {sparklines.map((series) => {
                  const latest = series.points[series.points.length - 1] ?? null;
                  const stroke = STATE_COLORS[series.state];
                  const pts = buildSparklinePoints(series.points, 200, 30);
                  return (
                    <button
                      key={series.id}
                      type="button"
                      onClick={() => onSelect(series.id)}
                      className="flex w-full items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0f0f10] px-3 py-2 text-left transition hover:border-white/[0.22] hover:bg-[#141416]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium text-[#ededed]">{series.name}</div>
                        <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#71717a]">
                          {t("serverStatus.latency.samples").replace("{n}", String(series.points.length))}
                        </div>
                      </div>

                      <div className="w-[130px] shrink-0 sm:w-[175px]">
                        {series.points.length < 2 ? (
                          <div className="flex h-[30px] items-center justify-center font-mono text-[10px] text-[#52525b]">
                            ● {latest !== null ? `${displayNum(latest, 1)} ms` : "—"}
                          </div>
                        ) : (
                          <svg viewBox="0 0 200 30" className="h-[30px] w-full overflow-visible" aria-hidden="true">
                            <polyline
                              fill="none"
                              stroke={stroke}
                              strokeWidth="1.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={pts}
                            />
                          </svg>
                        )}
                      </div>

                      <div className="w-16 shrink-0 text-right font-mono text-xs tabular-nums text-[#ededed]">
                        {latest === null ? "—" : `${displayNum(latest, 1)} ms`}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right: Horizontal Latency Ranking Bars */}
        <section className="flex min-h-0 flex-col rounded-lg border border-white/[0.08] bg-[#050505]">
          <div className="shrink-0 border-b border-white/[0.08] px-3.5 py-2.5">
            <h2 className="text-xs font-semibold text-[#ededed]">{t("serverStatus.latency.rankingTitle")}</h2>
            <p className="mt-0.5 text-[11px] text-[#71717a]">{t("serverStatus.latency.rankingSubtitle")}</p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {ranked.length === 0 ? (
              <div className="flex h-full min-h-[160px] items-center justify-center rounded-lg border border-dashed border-white/[0.08] bg-[#0f0f10] p-4 text-xs text-[#71717a]">
                {t("serverStatus.latency.noMeasured")}
              </div>
            ) : (
              <div className="space-y-2">
                {ranked.map((item, idx) => {
                  const pct = Math.max(4, Math.min(100, ((item.latencyMs ?? 0) / maxLatency) * 100));
                  const barColor = STATE_COLORS[item.state];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelect(item.id)}
                      className="block w-full rounded-lg border border-white/[0.08] bg-[#0f0f10] px-3 py-2.5 text-left transition hover:border-white/[0.22] hover:bg-[#141416]"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono text-[10px] text-[#52525b]">#{idx + 1}</span>
                          <span className="truncate font-medium text-[#ededed]">{item.name}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <StatusBadge state={item.state} />
                          <span className="w-16 text-right font-mono tabular-nums text-[#ededed]">
                            {displayNum(item.latencyMs, 2)} ms
                          </span>
                        </div>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: barColor }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
