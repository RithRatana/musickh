"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Cpu, Pause, Play, Terminal } from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import { formatTimestamp, STATE_COLORS, type ProbeLogEntry, type ServiceItem, type ServiceState } from "./types";

export function IncidentsTerminalView({
  incidents,
  unprobedServices,
  gpuState,
  probeLogs,
  logsPaused,
  onToggleLogsPaused,
  locale,
  onSelect,
  t,
}: {
  incidents: ServiceItem[];
  unprobedServices: ServiceItem[];
  gpuState: ServiceState;
  probeLogs: ProbeLogEntry[];
  logsPaused: boolean;
  onToggleLogsPaused: () => void;
  locale: string;
  onSelect: (id: string) => void;
  t: (key: string) => string;
}) {
  const [logFilter, setLogFilter] = useState<"all" | "warn_err">("all");

  const visibleLogs =
    logFilter === "all"
      ? probeLogs
      : probeLogs.filter((entry) => entry.severity === "WARN" || entry.severity === "ERR");

  return (
    <div className="grid h-full min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:divide-x lg:divide-white/[0.08]">
      {/* Left Column: Monochrome Incident Timeline */}
      <section className="flex h-full min-h-0 flex-col bg-[#0a0a0a]">
        <div className="flex shrink-0 items-center gap-2 border-b border-white/[0.08] px-4 py-3">
          <AlertTriangle className="h-4 w-4 text-[#f59e0b]" />
          <div>
            <h2 className="text-xs font-semibold text-[#ededed]">{t("serverStatus.incidents.timelineTitle")}</h2>
            <p className="mt-0.5 text-[11px] text-[#71717a]">{t("serverStatus.incidents.timelineSubtitle")}</p>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {incidents.length === 0 ? (
            <div className="flex min-h-[180px] flex-col items-center justify-center rounded-lg border border-dashed border-white/[0.08] bg-[#0f0f10] px-4 py-6 text-center">
              <CheckCircle2 className="h-7 w-7 text-[#10b981]" />
              <h3 className="mt-3 text-sm font-semibold text-[#ededed]">
                {t("serverStatus.incidents.allHealthyTitle")}
              </h3>
              <p className="mt-1 max-w-md text-xs leading-5 text-[#71717a]">
                {t("serverStatus.incidents.allHealthyDesc")}
              </p>
            </div>
          ) : (
            <div className="relative space-y-2.5 pl-5 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-white/[0.12]">
              {incidents.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className="relative flex w-full min-w-0 items-start justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0f0f10] p-3 text-left transition hover:border-white/[0.22] hover:bg-[#141416]"
                >
                  <span
                    className="absolute -left-[17px] top-4 h-2.5 w-2.5 rounded-full border-2 border-[#0a0a0a]"
                    style={{ backgroundColor: STATE_COLORS[item.state] }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-[#ededed]">{item.name}</span>
                    <span className="mt-1 block text-[11px] text-[#a1a1aa]">{item.error || item.summary}</span>
                    <span className="mt-1 block font-mono text-[10px] tabular-nums text-[#52525b]">
                      {formatTimestamp(item.checkedAt, locale, t("serverStatus.drawer.notChecked"))}
                    </span>
                  </span>
                  <StatusBadge state={item.state} />
                </button>
              ))}
            </div>
          )}

          {gpuState === "STANDBY" && (
            <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-[#f59e0b]/25 bg-[#f59e0b]/[0.06] p-3 text-xs text-[#fcd34d]">
              <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-[#f59e0b]" />
              <span>{t("serverStatus.incidents.standbyNote")}</span>
            </div>
          )}

          {unprobedServices.length > 0 && (
            <div className="mt-4 border-t border-white/[0.08] pt-3">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#71717a]">
                {t("serverStatus.incidents.unprobedHeading")} · {unprobedServices.length}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {unprobedServices.map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => onSelect(svc.id)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#0f0f10] px-2 py-1 text-[10px] text-[#a1a1aa] transition hover:border-white/[0.22] hover:text-[#ededed]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#52525b]" />
                    {svc.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Right Column: Live Probe Log Terminal */}
      <section className="flex h-full min-h-0 flex-col bg-[#050505]">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0a0a0a] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Terminal className="h-3.5 w-3.5 text-[#a1a1aa]" />
            <span className="font-mono text-xs font-semibold text-[#ededed]">
              {t("serverStatus.incidents.terminalTitle")}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-md border border-white/[0.08] bg-[#000000] p-0.5">
              <button
                type="button"
                onClick={() => setLogFilter("all")}
                className={`h-6 rounded px-2 text-[10px] font-semibold transition ${
                  logFilter === "all" ? "bg-[#ededed] text-[#000000]" : "text-[#71717a] hover:text-[#ededed]"
                }`}
              >
                {t("serverStatus.incidents.filterAll")}
              </button>
              <button
                type="button"
                onClick={() => setLogFilter("warn_err")}
                className={`h-6 rounded px-2 text-[10px] font-semibold transition ${
                  logFilter === "warn_err" ? "bg-[#ededed] text-[#000000]" : "text-[#71717a] hover:text-[#ededed]"
                }`}
              >
                {t("serverStatus.incidents.filterWarnErr")}
              </button>
            </div>
            <button
              type="button"
              onClick={onToggleLogsPaused}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-[#0f0f10] px-2 text-[10px] font-semibold text-[#d4d4d8] transition hover:border-white/[0.22] hover:text-white"
            >
              {logsPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              {logsPaused ? t("serverStatus.incidents.resume") : t("serverStatus.incidents.pause")}
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3.5 font-mono text-[11px] leading-5">
          {visibleLogs.length === 0 ? (
            <div className="flex h-full min-h-[180px] items-center justify-center text-[#52525b]">
              {t("serverStatus.incidents.emptyLog")}
            </div>
          ) : (
            <div className="space-y-1">
              {visibleLogs.map((entry) => {
                const tagColor =
                  entry.severity === "OK"
                    ? "text-[#10b981]"
                    : entry.severity === "WARN"
                      ? "text-[#f59e0b]"
                      : "text-[#ef4444]";
                return (
                  <div key={entry.id} className="flex items-start gap-2 text-[#a1a1aa]">
                    <span className="shrink-0 tabular-nums text-[#52525b]">[{entry.timestamp}]</span>
                    <span className={`w-11 shrink-0 font-semibold ${tagColor}`}>[{entry.severity}]</span>
                    <span className="shrink-0 text-[#ededed]">{entry.service}</span>
                    <span className="min-w-0 break-words text-[#71717a]">{entry.message}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
