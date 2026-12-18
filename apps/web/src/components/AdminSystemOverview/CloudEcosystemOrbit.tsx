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
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const activeId = hoveredId ?? focusedId;
  const cx = 300;
  const cy = 235;
  const radius = 166;
  const focusedVendor =
    orbitVendors.find((item) => item.id === activeId) ||
    configuredProviders.find((item) => item.id === activeId) ||
    orbitVendors[0] ||
    null;

  return (
    <div className="grid h-full min-h-0 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)] lg:divide-x lg:divide-white/[0.08]">
      {/* Left: Radial Hub-and-Spoke Orbit SVG */}
      <section className="flex h-full min-h-0 flex-col justify-between bg-[#050505] p-4">
        <div className="shrink-0">
          <h2 className="text-sm font-semibold text-[#ededed]">{t("serverStatus.cloud.heading")}</h2>
          <p className="mt-0.5 text-xs text-[#71717a]">{t("serverStatus.cloud.subheading")}</p>
        </div>

        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden py-1">
          <svg
            viewBox="0 0 600 470"
            preserveAspectRatio="xMidYMid meet"
            className="h-full max-h-[380px] w-full max-w-[580px]"
            role="img"
            aria-label={t("serverStatus.cloud.heading")}
          >
            <defs>
              <filter id="orbit-glow" x="-80%" y="-80%" width="260%" height="260%">
                <feGaussianBlur stdDeviation="2.4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Rotating dashed orbit rings centered at (300, 235) */}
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
              r={96}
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
              const isHighlighted = vendor.id === activeId;
              const color = STATE_COLORS[vendor.state];
              const isLive = vendor.state === "LIVE";
              const spokePath = `M ${cx} ${cy} L ${vx.toFixed(1)} ${vy.toFixed(1)}`;
              const spokeId = `orbit-spoke-${index}`;

              return (
                <g key={vendor.id}>
                  <path
                    id={spokeId}
                    d={spokePath}
                    fill="none"
                    stroke={color}
                    strokeWidth={isHighlighted ? 2.1 : 1.15}
                    strokeOpacity={isHighlighted ? 1 : hoveredId ? 0.18 : 0.42}
                    strokeDasharray={isLive ? undefined : "4 4"}
                  />
                  {isLive && !reducedMotion && (
                    <circle
                      r={isHighlighted ? 3.2 : 2.3}
                      fill="#10b981"
                      filter="url(#orbit-glow)"
                      opacity={hoveredId && !isHighlighted ? 0.2 : 1}
                    >
                      <animateMotion dur={`${2.2 + (index % 3) * 0.45}s`} repeatCount="indefinite">
                        <mpath href={`#${spokeId}`} />
                      </animateMotion>
                    </circle>
                  )}
                </g>
              );
            })}

            {/* Center Hub: MusicKH Core */}
            <g>
              <circle cx={cx} cy={cy} r={50} fill="#0f0f10" stroke="rgba(255,255,255,0.22)" strokeWidth="1.25" />
              <text x={cx} y={cy - 4} textAnchor="middle" fill="#ededed" fontSize="11.5" fontWeight="600">
                {t("serverStatus.cloud.coreTitle")}
              </text>
              <text x={cx} y={cy + 12} textAnchor="middle" fill="#71717a" fontSize="8.8">
                {t("serverStatus.cloud.coreSubtitle")}
              </text>
            </g>

            {/* Vendor Nodes */}
            {orbitVendors.map((vendor, index) => {
              const angle = (index / Math.max(1, orbitVendors.length)) * Math.PI * 2 - Math.PI / 2;
              const vx = cx + Math.cos(angle) * radius;
              const vy = cy + Math.sin(angle) * radius;
              const isHighlighted = vendor.id === activeId;
              const dimmed = hoveredId !== null && !isHighlighted;
              const color = STATE_COLORS[vendor.state];
              const shortName = vendor.name.replace(" · 4 vCPU", "").replace("PostgreSQL", "DB");

              return (
                <g
                  key={`node-${vendor.id}`}
                  onClick={() => setFocusedId(vendor.id)}
                  onMouseEnter={() => setHoveredId(vendor.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === vendor.id ? null : prev))}
                  style={{ opacity: dimmed ? 0.28 : 1, transition: "opacity 0.16s ease", cursor: "pointer" }}
                >
                  <rect
                    x={vx - 62}
                    y={vy - 21}
                    width={124}
                    height={42}
                    rx={8}
                    fill={isHighlighted ? "#141416" : "#0f0f10"}
                    stroke={isHighlighted ? "#ededed" : "rgba(255,255,255,0.12)"}
                    strokeWidth={isHighlighted ? 1.4 : 1}
                  />
                  <circle cx={vx - 49} cy={vy - 5} r={3.5} fill={color} />
                  <text x={vx - 40} y={vy - 2} fill="#ededed" fontSize="9.8" fontWeight="600">
                    {shortName.length > 15 ? `${shortName.slice(0, 14)}…` : shortName}
                  </text>
                  <text x={vx - 40} y={vy + 12} fill="#71717a" fontSize="8.5" fontFamily="ui-monospace, monospace">
                    {vendor.latencyMs === null ? vendor.state : `${displayNum(vendor.latencyMs, 1)} ms`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Focused Vendor Quick Bar */}
        {focusedVendor && (
          <div className="mt-2 flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0f0f10] px-3.5 py-2.5">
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

      {/* Right: Scrollable Service Status Ledger */}
      <section className="flex h-full min-h-0 flex-col bg-[#0a0a0a]">
        <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-4 py-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#a1a1aa]">
            {t("serverStatus.cloud.vendorListTitle")}
          </h3>
          <span className="font-mono text-[10px] tabular-nums text-[#71717a]">{orbitVendors.length}</span>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <div className="space-y-1.5">
            {orbitVendors.map((vendor) => {
              const active = vendor.id === activeId;
              return (
                <div
                  key={vendor.id}
                  onClick={() => setFocusedId(vendor.id)}
                  onMouseEnter={() => setHoveredId(vendor.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === vendor.id ? null : prev))}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setFocusedId(vendor.id);
                    }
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

          {/* Configured External AI Providers */}
          <div className="border-t border-white/[0.08] pt-3">
            <h4 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#71717a]">
              {t("serverStatus.cloud.configuredAiTitle")}
            </h4>
            {configuredProviders.length === 0 ? (
              <p className="rounded-lg border border-white/[0.06] bg-[#0f0f10] px-3 py-2.5 text-xs text-[#71717a]">
                {t("serverStatus.cloud.noExternalAi")}
              </p>
            ) : (
              <div className="space-y-1.5">
                {configuredProviders.map((provider) => (
                  <button
                    key={provider.id}
                    type="button"
                    onClick={() => onSelectDetails(provider.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0f0f10] px-3 py-2 text-left transition hover:border-white/[0.22] hover:bg-[#141416]"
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
          </div>
        </div>
      </section>
    </div>
  );
}
