"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import styles from "./AdminSystemMonitor.module.css";
import { StatusBadge } from "./StatusBadge";
import { displayNum, formatTimestamp, STATE_COLORS, type ServiceItem } from "./types";

const ORBIT_VENDOR_IDS = [
  "cloudflare-edge",
  "vercel-hosting",
  "contabo-vps",
  "neon-provider",
  "gpu-worker",
  "github",
  "r2-storage",
];

export function CloudEcosystemOrbit({
  externalProviders,
  configuredProviders,
  locale,
  onSelectDetails,
  t,
}: {
  externalProviders: ServiceItem[];
  configuredProviders: ServiceItem[];
  locale: string;
  onSelectDetails: (id: string) => void;
  t: (key: string) => string;
}) {
  const orbitVendors = ORBIT_VENDOR_IDS.map((id) => externalProviders.find((item) => item.id === id)).filter(
    (item): item is ServiceItem => Boolean(item)
  );
  const [focusedId, setFocusedId] = useState<string>(orbitVendors[0]?.id ?? "cloudflare-edge");
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const cx = 260;
  const cy = 210;
  const radius = 148;
  const focusedVendor =
    orbitVendors.find((item) => item.id === focusedId) ||
    configuredProviders.find((item) => item.id === focusedId) ||
    orbitVendors[0] ||
    null;

  return (
    <div className="space-y-4">
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        {/* Left: Radial Hub-and-Spoke Orbit SVG */}
        <section className="flex min-w-0 flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-4">
          <div className="mb-2">
            <h2 className="text-sm font-semibold text-[#ededed]">{t("serverStatus.cloud.heading")}</h2>
            <p className="mt-0.5 text-xs text-[#71717a]">{t("serverStatus.cloud.subheading")}</p>
          </div>

          <div className="flex items-center justify-center overflow-hidden">
            <svg viewBox="0 0 520 420" className="h-[340px] w-full max-w-[520px]" role="img" aria-label="Cloud Ecosystem Topology">
              {/* Rotating dashed orbit rings */}
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeDasharray="4 6"
                className={styles.orbitRingSlow}
              />
              <circle
                cx={cx}
                cy={cy}
                r={86}
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="2 5"
                className={styles.orbitRingReverse}
              />

              {/* Spokes from MusicKH Core to each vendor */}
              {orbitVendors.map((vendor, index) => {
                const angle = (index / Math.max(1, orbitVendors.length)) * Math.PI * 2 - Math.PI / 2;
                const vx = cx + Math.cos(angle) * radius;
                const vy = cy + Math.sin(angle) * radius;
                const isFocused = vendor.id === focusedId;
                const color = STATE_COLORS[vendor.state];
                const isLive = vendor.state === "LIVE";
                const spokePath = `M ${cx} ${cy} L ${vx.toFixed(1)} ${vy.toFixed(1)}`;

                return (
                  <g key={vendor.id}>
                    <path
                      d={spokePath}
                      fill="none"
                      stroke={color}
                      strokeWidth={isFocused ? 2 : 1.1}
                      strokeOpacity={isFocused ? 1 : 0.42}
                      strokeDasharray={isLive ? undefined : "4 4"}
                    />
                    {isLive && !reducedMotion && (
                      <circle r={isFocused ? 3 : 2.25} fill="#10b981">
                        <animateMotion
                          dur={`${2.4 + (index % 3) * 0.5}s`}
                          repeatCount="indefinite"
                          path={spokePath}
                        />
                      </circle>
                    )}
                  </g>
                );
              })}

              {/* Center Hub: MusicKH Core */}
              <g>
                <circle cx={cx} cy={cy} r={48} fill="#0f0f10" stroke="rgba(255,255,255,0.22)" strokeWidth="1.25" />
                <text x={cx} y={cy - 4} textAnchor="middle" fill="#ededed" fontSize="11" fontWeight="600">
                  {t("serverStatus.cloud.coreTitle")}
                </text>
                <text x={cx} y={cy + 12} textAnchor="middle" fill="#71717a" fontSize="8.5">
                  {t("serverStatus.cloud.coreSubtitle")}
                </text>
              </g>

              {/* Vendor Nodes */}
              {orbitVendors.map((vendor, index) => {
                const angle = (index / Math.max(1, orbitVendors.length)) * Math.PI * 2 - Math.PI / 2;
                const vx = cx + Math.cos(angle) * radius;
                const vy = cy + Math.sin(angle) * radius;
                const isFocused = vendor.id === focusedId;
                const color = STATE_COLORS[vendor.state];
                const shortName = vendor.name.replace(" · 4 vCPU", "").replace("PostgreSQL", "DB");

                return (
                  <g
                    key={`node-${vendor.id}`}
                    onClick={() => setFocusedId(vendor.id)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={vx - 54}
                      y={vy - 20}
                      width={108}
                      height={40}
                      rx={8}
                      fill={isFocused ? "#141416" : "#0f0f10"}
                      stroke={isFocused ? "#ededed" : "rgba(255,255,255,0.12)"}
                      strokeWidth={isFocused ? 1.4 : 1}
                    />
                    <circle cx={vx - 41} cy={vy - 5} r={3.5} fill={color} />
                    <text x={vx - 32} y={vy - 2} fill="#ededed" fontSize="9.5" fontWeight="600">
                      {shortName.slice(0, 14)}
                    </text>
                    <text x={vx - 32} y={vy + 11} fill="#71717a" fontSize="8.5" fontFamily="monospace">
                      {vendor.latencyMs === null ? vendor.state : `${displayNum(vendor.latencyMs, 1)} ms`}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Focused Vendor Quick Bar */}
          {focusedVendor && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0f0f10] px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-xs font-semibold text-[#ededed]">{focusedVendor.name}</span>
                  <StatusBadge state={focusedVendor.state} />
                </div>
                <p className="mt-0.5 truncate text-[11px] text-[#71717a]">{focusedVendor.error || focusedVendor.summary}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs tabular-nums text-[#a1a1aa]">
                  {focusedVendor.latencyMs === null ? "— ms" : `${displayNum(focusedVendor.latencyMs, 2)} ms`}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectDetails(focusedVendor.id)}
                  className="h-7 rounded-md bg-[#ededed] px-2.5 text-[11px] font-semibold text-[#000000] transition hover:bg-white"
                >
                  {t("serverStatus.cloud.openDetails")}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Right: Compact Vendor Status List */}
        <section className="flex min-w-0 flex-col rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#a1a1aa]">
              {t("serverStatus.cloud.vendorListTitle")}
            </h3>
            <span className="font-mono text-[10px] text-[#71717a]">{orbitVendors.length}</span>
          </div>

          <div className="space-y-1.5">
            {orbitVendors.map((vendor) => {
              const active = vendor.id === focusedId;
              return (
                <div
                  key={vendor.id}
                  onClick={() => setFocusedId(vendor.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setFocusedId(vendor.id);
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2.5 transition ${
                    active
                      ? "border-white/[0.24] bg-[#141416]"
                      : "border-white/[0.08] bg-[#0f0f10] hover:border-white/[0.18] hover:bg-[#141416]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs font-semibold text-[#ededed]">{vendor.name}</span>
                      <span className="hidden rounded border border-white/[0.08] px-1.5 py-0.5 text-[9px] text-[#71717a] sm:inline">
                        {vendor.category}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-[#71717a]">{vendor.role}</p>
                    <p className="mt-0.5 font-mono text-[9px] tabular-nums text-[#52525b]">
                      {t("serverStatus.cloud.checked")}: {formatTimestamp(vendor.checkedAt, locale, t("serverStatus.drawer.notChecked"))}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge state={vendor.state} />
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] tabular-nums text-[#a1a1aa]">
                        {vendor.latencyMs === null ? "— ms" : `${displayNum(vendor.latencyMs, 2)} ms`}
                      </span>
                      {vendor.link && (
                        <a
                          href={vendor.link}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-0.5 text-[10px] text-[#a1a1aa] hover:text-[#ededed]"
                        >
                          {t("serverStatus.cloud.openLink")}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Configured External AI Providers */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0a0a0a] p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-[#a1a1aa]">
          {t("serverStatus.cloud.configuredAiTitle")}
        </h3>
        {configuredProviders.length === 0 ? (
          <p className="rounded-lg border border-white/[0.06] bg-[#0f0f10] px-3 py-2.5 text-xs text-[#71717a]">
            {t("serverStatus.cloud.noExternalAi")}
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {configuredProviders.map((provider) => (
              <button
                key={provider.id}
                type="button"
                onClick={() => onSelectDetails(provider.id)}
                className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0f0f10] p-3 text-left transition hover:border-white/[0.22] hover:bg-[#141416]"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-[#ededed]">{provider.name}</div>
                  <div className="mt-0.5 truncate text-[10px] text-[#71717a]">{provider.role}</div>
                </div>
                <StatusBadge state={provider.state} />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
