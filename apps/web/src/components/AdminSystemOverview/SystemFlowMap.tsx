"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./AdminSystemMonitor.module.css";
import { StatusBadge } from "./StatusBadge";
import {
  displayNum,
  FLOW_EDGES,
  STATE_COLORS,
  type FlowFilter,
  type FlowLayerDef,
  type ServiceItem,
  type ServiceState,
} from "./types";

interface WireGeometry {
  key: string;
  from: string;
  to: string;
  path: string;
  state: ServiceState;
  durationSec: number;
}

function buildOrthogonalPath(x1: number, y1: number, x2: number, y2: number, busOffset: number): string {
  const midY = y1 + (y2 - y1) * 0.5 + busOffset;
  const dx = x2 - x1;
  const r = Math.min(8, Math.abs(dx) / 2, Math.abs(midY - y1) / 2, Math.abs(y2 - midY) / 2);

  if (Math.abs(dx) < 2) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }
  const dir = dx > 0 ? 1 : -1;
  return [
    `M ${x1} ${y1}`,
    `L ${x1} ${midY - r}`,
    `Q ${x1} ${midY} ${x1 + dir * r} ${midY}`,
    `L ${x2 - dir * r} ${midY}`,
    `Q ${x2} ${midY} ${x2} ${midY + r}`,
    `L ${x2} ${y2}`,
  ].join(" ");
}

function edgeState(fromState: ServiceState, toState: ServiceState): ServiceState {
  if (fromState === "DOWN" || toState === "DOWN") return "DOWN";
  if (fromState === "DEGRADED" || toState === "DEGRADED") return "DEGRADED";
  if (fromState === "STANDBY" || toState === "STANDBY") return "STANDBY";
  if (fromState === "LIVE" && toState === "LIVE") return "LIVE";
  return "UNSET";
}

export function SystemFlowMap({
  layers,
  filter,
  selectedServiceId,
  fullscreen,
  stateForNode,
  onSelect,
  t,
  hostMetrics,
}: {
  layers: FlowLayerDef[];
  filter: FlowFilter;
  selectedServiceId: string | null;
  fullscreen: boolean;
  stateForNode: (id: string) => ServiceItem;
  onSelect: (id: string) => void;
  t: (key: string) => string;
  hostMetrics: { load: string; ram: string; disk: string; uptime: string };
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [wires, setWires] = useState<WireGeometry[]>([]);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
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

  const recomputeWires = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const nextWires: WireGeometry[] = [];
    FLOW_EDGES.forEach((edge, idx) => {
      const fromEl = nodeRefs.current[edge.from];
      const toEl = nodeRefs.current[edge.to];
      if (!fromEl || !toEl) return;

      const fRect = fromEl.getBoundingClientRect();
      const tRect = toEl.getBoundingClientRect();
      const x1 = fRect.left - rect.left + fRect.width / 2;
      const y1 = fRect.bottom - rect.top;
      const x2 = tRect.left - rect.left + tRect.width / 2;
      const y2 = tRect.top - rect.top;

      if (y2 <= y1) return;
      const busOffset = ((idx % 5) - 2) * 3.5;
      const fromSvc = stateForNode(edge.from);
      const toSvc = stateForNode(edge.to);
      const st = edgeState(fromSvc.state, toSvc.state);

      nextWires.push({
        key: `${edge.from}->${edge.to}`,
        from: edge.from,
        to: edge.to,
        path: buildOrthogonalPath(x1, y1, x2, y2, busOffset),
        state: st,
        durationSec: 2.2 + (idx % 4) * 0.45,
      });
    });

    setCanvasSize({ width: rect.width, height: rect.height });
    setWires(nextWires);
  }, [stateForNode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const raf = requestAnimationFrame(recomputeWires);
    const ro = new ResizeObserver(() => {
      requestAnimationFrame(recomputeWires);
    });
    ro.observe(container);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [recomputeWires, filter, fullscreen]);

  const relatedIds = useMemo(() => {
    if (!hoveredId) return null;
    const set = new Set<string>([hoveredId]);
    for (const edge of FLOW_EDGES) {
      if (edge.from === hoveredId) set.add(edge.to);
      if (edge.to === hoveredId) set.add(edge.from);
    }
    return set;
  }, [hoveredId]);

  const nodeFilterMap = useMemo(() => {
    const map = new Map<string, FlowFilter[]>();
    for (const layer of layers) {
      for (const n of layer.nodes) map.set(n.serviceId, n.filters);
    }
    return map;
  }, [layers]);

  return (
    <div
      ref={containerRef}
      className={`${styles.dotCanvas} relative min-w-0 overflow-hidden rounded-xl border border-white/[0.08] p-3 sm:p-5`}
    >
      {/* 90° Orthogonal SVG Bus-Bar Overlay */}
      {canvasSize.width > 0 && canvasSize.height > 0 && (
        <svg
          width={canvasSize.width}
          height={canvasSize.height}
          className="pointer-events-none absolute inset-0 z-[1]"
          aria-hidden="true"
        >
          {wires.map((wire) => {
            const matchesFilter =
              filter === "all" ||
              Boolean(
                nodeFilterMap.get(wire.from)?.includes(filter) &&
                  nodeFilterMap.get(wire.to)?.includes(filter)
              );
            const isHighlighted = hoveredId !== null && (wire.from === hoveredId || wire.to === hoveredId);
            const isDimmed = !matchesFilter || (hoveredId !== null && !isHighlighted);
            const strokeColor = STATE_COLORS[wire.state];
            const isLive = wire.state === "LIVE";

            return (
              <g key={wire.key} style={{ opacity: isDimmed ? 0.14 : isHighlighted ? 1 : 0.72 }}>
                <path
                  d={wire.path}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isHighlighted ? 1.75 : 1.15}
                  strokeDasharray={isLive ? undefined : "4 4"}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {isLive && !reducedMotion && !isDimmed && (
                  <circle r={isHighlighted ? 3 : 2.25} fill="#10b981">
                    <animateMotion
                      dur={`${wire.durationSec}s`}
                      repeatCount="indefinite"
                      path={wire.path}
                    />
                  </circle>
                )}
              </g>
            );
          })}
        </svg>
      )}

      {/* 5 Production Layers */}
      <div className="relative z-[2] space-y-8">
        {layers.map((layer, layerIdx) => (
          <section
            key={layer.number}
            className="min-w-0 rounded-xl border border-white/[0.08] bg-[#0a0a0a]/90 p-3 sm:p-4"
          >
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#ededed]">
                <span className="mr-2 font-mono text-[#71717a]">{layer.number}</span>
                {t(layer.titleKey)}
              </h3>
              <p className="text-[11px] text-[#71717a]">{t(layer.descKey)}</p>
            </div>

            {layerIdx === 1 && (
              <div className="mb-3 grid grid-cols-2 gap-2 rounded-lg border border-white/[0.08] bg-[#000000] px-3 py-2 sm:grid-cols-4">
                <span className="text-[10px] text-[#71717a]">
                  {t("serverStatus.latency.cpuLoad")}{" "}
                  <b className="ml-1 font-mono tabular-nums text-[#ededed]">{hostMetrics.load}</b>
                </span>
                <span className="text-[10px] text-[#71717a]">
                  {t("serverStatus.latency.ram")}{" "}
                  <b className="ml-1 font-mono tabular-nums text-[#ededed]">{hostMetrics.ram}</b>
                </span>
                <span className="text-[10px] text-[#71717a]">
                  {t("serverStatus.latency.diskUsage")}{" "}
                  <b className="ml-1 font-mono tabular-nums text-[#ededed]">{hostMetrics.disk}</b>
                </span>
                <span className="text-[10px] text-[#71717a]">
                  {t("serverStatus.latency.hostUptime")}{" "}
                  <b className="ml-1 font-mono tabular-nums text-[#ededed]">{hostMetrics.uptime}</b>
                </span>
              </div>
            )}

            <div
              className={`grid min-w-0 gap-3 ${
                layer.nodes.length >= 5
                  ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
                  : layer.nodes.length === 4
                    ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"
                    : layer.nodes.length === 1
                      ? "grid-cols-1 max-w-md mx-auto"
                      : "grid-cols-1 md:grid-cols-2"
              }`}
            >
              {layer.nodes.map((node) => {
                const item = stateForNode(node.serviceId);
                const Icon = node.icon;
                const filterMatch = filter === "all" || node.filters.includes(filter);
                const hoverMatch = relatedIds === null || relatedIds.has(node.serviceId);
                const dimmed = !filterMatch || !hoverMatch;
                const selected = selectedServiceId === node.serviceId;
                const dotColor = STATE_COLORS[item.state];

                return (
                  <button
                    key={node.serviceId}
                    ref={(el) => {
                      nodeRefs.current[node.serviceId] = el;
                    }}
                    type="button"
                    onClick={() => onSelect(node.serviceId)}
                    onMouseEnter={() => setHoveredId(node.serviceId)}
                    onMouseLeave={() => setHoveredId(null)}
                    className={`group relative min-w-0 rounded-lg border p-3 text-left transition-all ${
                      selected
                        ? "border-white/[0.32] bg-[#141416]"
                        : "border-white/[0.08] bg-[#0f0f10] hover:border-white/[0.22] hover:bg-[#141416]"
                    } ${dimmed ? "opacity-30" : "opacity-100"}`}
                  >
                    {/* Top port dot */}
                    {layerIdx > 0 && (
                      <span
                        className="pointer-events-none absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full border border-white/[0.22] bg-[#0a0a0a]"
                        style={{ borderColor: `${dotColor}88` }}
                        aria-hidden="true"
                      />
                    )}
                    {/* Bottom port dot */}
                    {layerIdx < layers.length - 1 && (
                      <span
                        className="pointer-events-none absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full border border-white/[0.22] bg-[#0a0a0a]"
                        style={{ borderColor: `${dotColor}88` }}
                        aria-hidden="true"
                      />
                    )}

                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span className="mt-0.5 rounded-md border border-white/[0.08] bg-[#0a0a0a] p-1.5 text-[#a1a1aa] group-hover:text-[#ededed]">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-[#ededed]">{node.title}</span>
                          <span className="mt-0.5 block truncate font-mono text-[10px] text-[#71717a]">
                            {node.subtitle}
                          </span>
                        </span>
                      </div>
                      <StatusBadge state={item.state} />
                    </div>

                    <div className="mt-2.5 space-y-1 border-t border-white/[0.06] pt-2 text-[10px]">
                      <div className="flex items-center justify-between gap-2 text-[#71717a]">
                        <span>{t("serverStatus.flow.latencyLabel")}</span>
                        <span className="font-mono tabular-nums text-[#d4d4d8]">
                          {item.latencyMs === null ? "—" : `${displayNum(item.latencyMs, 2)} ms`}
                        </span>
                      </div>
                      <p className="line-clamp-2 leading-4 text-[#71717a]">{item.error || item.summary}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
