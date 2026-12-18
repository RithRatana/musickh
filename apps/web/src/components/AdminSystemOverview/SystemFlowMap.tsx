"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Cpu, Globe2, Layers, Maximize, Minus, Plus, Shield, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import styles from "./AdminSystemMonitor.module.css";
import {
  FIBER_COLS,
  FIBER_EDGES,
  FIBER_NH,
  FIBER_NODES,
  FIBER_NW,
  STATE_COLORS,
  displayNum,
  type FlowFilter,
  type ServiceItem,
  type ServiceState,
} from "./types";

const FLOW_FILTERS: Array<{ id: FlowFilter; labelKey: string; icon: LucideIcon }> = [
  { id: "all", labelKey: "serverStatus.filters.all", icon: Layers },
  { id: "website", labelKey: "serverStatus.filters.website", icon: Globe2 },
  { id: "studio", labelKey: "serverStatus.filters.studio", icon: Sparkles },
  { id: "admin", labelKey: "serverStatus.filters.admin", icon: Shield },
  { id: "ai", labelKey: "serverStatus.filters.ai", icon: Cpu },
];

const VIEW_W = 1240;
const VIEW_H = 530;
const MIN_SCALE = 0.65;
const MAX_SCALE = 2.2;

function worstState(a: ServiceState, b: ServiceState): ServiceState {
  if (a === "DOWN" || b === "DOWN") return "DOWN";
  if (a === "DEGRADED" || b === "DEGRADED") return "DEGRADED";
  if (a === "STANDBY" || b === "STANDBY") return "STANDBY";
  if (a === "UNSET" || b === "UNSET") return "UNSET";
  return "LIVE";
}

function buildOrthoPath(x1: number, y1: number, x2: number, y2: number, busX: number, radius = 11): string {
  if (Math.abs(y1 - y2) < 1) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }
  const dy = y2 > y1 ? 1 : -1;
  const r = Math.min(radius, Math.abs(busX - x1) / 2, Math.abs(x2 - busX) / 2, Math.abs(y2 - y1) / 2);
  return [
    `M ${x1} ${y1}`,
    `L ${busX - r} ${y1}`,
    `Q ${busX} ${y1} ${busX} ${y1 + dy * r}`,
    `L ${busX} ${y2 - dy * r}`,
    `Q ${busX} ${y2} ${busX + r} ${y2}`,
    `L ${x2} ${y2}`,
  ].join(" ");
}

function durationFromLatency(latencyMs: number | null): string {
  if (latencyMs === null) return "2.2s";
  const sec = Math.max(1.3, Math.min(3.4, 1.3 + latencyMs / 180));
  return `${sec.toFixed(2)}s`;
}

export function SystemFlowMap({
  filter,
  onFilterChange,
  selectedServiceId,
  stateForNode,
  onSelect,
  t,
  hostMetrics,
}: {
  filter: FlowFilter;
  onFilterChange: (next: FlowFilter) => void;
  selectedServiceId: string | null;
  stateForNode: (serviceId: string) => ServiceItem;
  onSelect: (serviceId: string) => void;
  t: (key: string) => string;
  hostMetrics: {
    load: string;
    ram: string;
    disk: string;
    uptime: string;
  };
}) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [transform, setTransform] = useState({ scale: 1, tx: 0, ty: 0 });
  const dragRef = useRef<{ active: boolean; moved: boolean; startX: number; startY: number; origTx: number; origTy: number }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origTx: 0,
    origTy: 0,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const nodeById = useMemo(() => new Map(FIBER_NODES.map((n) => [n.id, n])), []);

  const neighborMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const node of FIBER_NODES) {
      map.set(node.id, new Set([node.id]));
    }
    for (const edge of FIBER_EDGES) {
      map.get(edge.from)?.add(edge.to);
      map.get(edge.to)?.add(edge.from);
    }
    return map;
  }, []);

  const junctionDots = useMemo(() => {
    const counts = new Map<string, { x: number; y: number; from: string; count: number }>();
    for (const edge of FIBER_EDGES) {
      const src = nodeById.get(edge.from);
      if (!src) continue;
      const y1 = src.y + FIBER_NH / 2;
      const key = `${edge.from}:${edge.busX}`;
      const existing = counts.get(key);
      if (existing) existing.count += 1;
      else counts.set(key, { x: edge.busX, y: y1, from: edge.from, count: 1 });
    }
    return Array.from(counts.values()).filter((item) => item.count > 1);
  }, [nodeById]);

  const applyZoom = useCallback((deltaFactor: number) => {
    setTransform((prev) => {
      const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, Math.round(prev.scale * deltaFactor * 100) / 100));
      return { ...prev, scale: nextScale };
    });
  }, []);

  const resetView = useCallback(() => {
    setTransform({ scale: 1, tx: 0, ty: 0 });
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.9;
    setTransform((prev) => {
      const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev.scale * factor));
      return { ...prev, scale: nextScale };
    });
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-fiber-node='true']")) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origTx: transform.tx,
      origTy: transform.ty,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }, [transform.tx, transform.ty]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragRef.current.moved = true;
    const rect = viewportRef.current?.getBoundingClientRect();
    const ratioX = rect && rect.width > 0 ? VIEW_W / rect.width : 1;
    const ratioY = rect && rect.height > 0 ? VIEW_H / rect.height : 1;
    setTransform((prev) => ({
      ...prev,
      tx: dragRef.current.origTx + dx * ratioX,
      ty: dragRef.current.origTy + dy * ratioY,
    }));
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  }, []);

  const isNodeFilterMatch = useCallback(
    (nodeId: string) => {
      if (filter === "all") return true;
      const node = nodeById.get(nodeId);
      return node ? node.filters.includes(filter) : true;
    },
    [filter, nodeById]
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Top Toolbar inside unified monitor frame */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0a0a0a] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {FLOW_FILTERS.map(({ id, labelKey, icon: Icon }) => {
            const active = filter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onFilterChange(id)}
                className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[11px] font-semibold transition ${
                  active
                    ? "border-[#ededed] bg-[#ededed] text-[#000000]"
                    : "border-white/[0.08] bg-[#0f0f10] text-[#a1a1aa] hover:border-white/[0.22] hover:text-[#ededed]"
                }`}
              >
                <Icon className="h-3 w-3" />
                {t(labelKey)}
              </button>
            );
          })}
        </div>

        {/* Zoom / Pan Toolbar Controls */}
        <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#000000] p-0.5">
          <button
            type="button"
            onClick={() => applyZoom(0.88)}
            aria-label="Zoom out"
            className="inline-flex h-6 w-6 items-center justify-center rounded text-[#a1a1aa] transition hover:bg-[#141416] hover:text-[#ededed]"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span className="min-w-[42px] text-center font-mono text-[10px] tabular-nums text-[#a1a1aa]">
            {Math.round(transform.scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => applyZoom(1.14)}
            aria-label="Zoom in"
            className="inline-flex h-6 w-6 items-center justify-center rounded text-[#a1a1aa] transition hover:bg-[#141416] hover:text-[#ededed]"
          >
            <Plus className="h-3 w-3" />
          </button>
          <div className="mx-0.5 h-3.5 w-px bg-white/[0.08]" />
          <button
            type="button"
            onClick={resetView}
            className="inline-flex h-6 items-center gap-1 rounded px-2 text-[10px] font-semibold text-[#d4d4d8] transition hover:bg-[#141416] hover:text-white"
          >
            <Maximize className="h-2.5 w-2.5" />
            {t("serverStatus.flow.fit")}
          </button>
        </div>
      </div>

      {/* Interactive Fiber-Optic SVG Canvas */}
      <div
        ref={viewportRef}
        className={styles.mapViewport}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full select-none"
          role="img"
          aria-label={t("serverStatus.flow.heading")}
        >
          <defs>
            <filter id="glow-green" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g transform={`translate(${transform.tx.toFixed(1)}, ${transform.ty.toFixed(1)}) scale(${transform.scale.toFixed(3)})`}>
            {/* 5 Column Headers */}
            {FIBER_COLS.map((col, idx) => (
              <g key={col.labelKey} transform={`translate(${col.x}, 24)`}>
                <text
                  x={0}
                  y={0}
                  fill="#71717a"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  letterSpacing="0.08em"
                >
                  {t(col.labelKey).toUpperCase()}
                </text>
                <line x1={0} y1={9} x2={FIBER_NW} y2={9} stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
                {/* Compact Contabo VPS host metrics bar inside Col 3 */}
                {idx === 2 && (
                  <g transform="translate(0, 374)">
                    <rect
                      x={0}
                      y={0}
                      width={FIBER_NW}
                      height={74}
                      rx={8}
                      fill="#0f0f10"
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth="1"
                    />
                    <text
                      x={10}
                      y={16}
                      fill="#71717a"
                      fontSize="8.5"
                      fontWeight="600"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      letterSpacing="0.06em"
                    >
                      CONTABO VPS · 4 vCPU
                    </text>
                    <line x1={10} y1={23} x2={FIBER_NW - 10} y2={23} stroke="rgba(255,255,255,0.06)" />
                    <text x={10} y={39} fill="#71717a" fontSize="9" fontFamily="ui-monospace, monospace">
                      CPU
                    </text>
                    <text x={84} y={39} textAnchor="end" fill="#ededed" fontSize="9" fontFamily="ui-monospace, monospace">
                      {hostMetrics.load}
                    </text>
                    <text x={98} y={39} fill="#71717a" fontSize="9" fontFamily="ui-monospace, monospace">
                      RAM
                    </text>
                    <text x={FIBER_NW - 10} y={39} textAnchor="end" fill="#ededed" fontSize="9" fontFamily="ui-monospace, monospace">
                      {hostMetrics.ram}
                    </text>
                    <text x={10} y={58} fill="#71717a" fontSize="9" fontFamily="ui-monospace, monospace">
                      Disk
                    </text>
                    <text x={84} y={58} textAnchor="end" fill="#ededed" fontSize="9" fontFamily="ui-monospace, monospace">
                      {hostMetrics.disk}
                    </text>
                    <text x={98} y={58} fill="#71717a" fontSize="9" fontFamily="ui-monospace, monospace">
                      Up
                    </text>
                    <text x={FIBER_NW - 10} y={58} textAnchor="end" fill="#ededed" fontSize="9" fontFamily="ui-monospace, monospace">
                      {hostMetrics.uptime}
                    </text>
                  </g>
                )}
              </g>
            ))}

            {/* Dual-Layer Fiber-Optic Orthogonal Bus-Bar Edges */}
            {FIBER_EDGES.map((edge, idx) => {
              const src = nodeById.get(edge.from);
              const dst = nodeById.get(edge.to);
              if (!src || !dst) return null;

              const srcColX = FIBER_COLS[src.col].x;
              const dstColX = FIBER_COLS[dst.col].x;
              const x1 = srcColX + FIBER_NW;
              const y1 = src.y + FIBER_NH / 2;
              const x2 = dstColX;
              const y2 = dst.y + FIBER_NH / 2;
              const d = buildOrthoPath(x1, y1, x2, y2, edge.busX, 11);

              const srcSvc = stateForNode(src.serviceId);
              const dstSvc = stateForNode(dst.serviceId);
              const edgeState = worstState(srcSvc.state, dstSvc.state);
              const isLive = edgeState === "LIVE";
              const color = STATE_COLORS[edgeState];

              const filterVisible = isNodeFilterMatch(edge.from) && isNodeFilterMatch(edge.to);
              const isConnectedHover = hoveredId === edge.from || hoveredId === edge.to;
              const dimmed =
                (!filterVisible) ||
                (hoveredId !== null && !isConnectedHover);

              const edgeOpacity = dimmed ? 0.08 : 1;
              const pathId = `fiber-path-${idx}`;
              const dur = durationFromLatency(dstSvc.latencyMs ?? srcSvc.latencyMs);

              return (
                <g key={pathId} style={{ opacity: edgeOpacity, transition: "opacity 0.16s ease" }}>
                  {/* Layer 1: Dark rail track */}
                  <path
                    d={d}
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth={isConnectedHover ? 2.2 : 1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {isLive ? (
                    <>
                      {/* Layer 2: Solid emerald core */}
                      <path
                        id={pathId}
                        d={d}
                        fill="none"
                        stroke="#10b981"
                        strokeOpacity={isConnectedHover ? 0.85 : 0.28}
                        strokeWidth={isConnectedHover ? 2.3 : 1.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {/* Layer 3: Animated laser-dash flow */}
                      <path
                        d={d}
                        stroke="#10b981"
                        strokeOpacity={isConnectedHover ? 1 : 0.72}
                        className={styles.wireFlow}
                        style={{ "--wire-dur": dur } as React.CSSProperties}
                      />
                      {/* Glowing data packet traveling left -> right */}
                      {!reducedMotion && !dimmed && (
                        <circle
                          r={isConnectedHover ? 3.2 : 2.4}
                          fill="#10b981"
                          filter="url(#glow-green)"
                        >
                          <animateMotion
                            dur={dur}
                            begin={`${(idx % 5) * 0.28}s`}
                            repeatCount="indefinite"
                          >
                            <mpath href={`#${pathId}`} />
                          </animateMotion>
                        </circle>
                      )}
                    </>
                  ) : (
                    <path
                      d={d}
                      fill="none"
                      stroke={color}
                      strokeOpacity={isConnectedHover ? 0.95 : 0.52}
                      strokeWidth={isConnectedHover ? 2.2 : 1.4}
                      strokeDasharray="5 5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </g>
              );
            })}

            {/* Junction Solder Dots at Trunk Split Points */}
            {junctionDots.map((dot) => {
              const src = nodeById.get(dot.from);
              const svcState = src ? stateForNode(src.serviceId).state : "UNSET";
              const isHighlighted = hoveredId === dot.from;
              const dimmed = hoveredId !== null && !isHighlighted;
              return (
                <circle
                  key={`dot-${dot.from}-${dot.x}`}
                  cx={dot.x}
                  cy={dot.y}
                  r={2.5}
                  fill={svcState === "LIVE" ? "#10b981" : STATE_COLORS[svcState]}
                  fillOpacity={dimmed ? 0.15 : 0.85}
                  stroke="#050505"
                  strokeWidth="1"
                />
              );
            })}

            {/* 15 Production Nodes */}
            {FIBER_NODES.map((node) => {
              const x = FIBER_COLS[node.col].x;
              const y = node.y;
              const svc = stateForNode(node.serviceId);
              const color = STATE_COLORS[svc.state];
              const isSelected = selectedServiceId === node.serviceId;
              const isHovered = hoveredId === node.id;
              const isNeighbor = hoveredId !== null && (neighborMap.get(hoveredId)?.has(node.id) ?? false);
              const filterMatch = isNodeFilterMatch(node.id);
              const dimmed = !filterMatch || (hoveredId !== null && !isNeighbor);

              const subtitle =
                node.id === "gpu" && svc.metrics[0]?.value && svc.metrics[0].value !== "UNSET"
                  ? `${svc.metrics[0].value} · Tesla T4`
                  : node.subtitle;

              const rightReadout =
                svc.latencyMs !== null ? `${displayNum(svc.latencyMs, 0)}ms` : svc.state;

              return (
                <g
                  key={node.id}
                  data-fiber-node="true"
                  transform={`translate(${x}, ${y})`}
                  style={{
                    opacity: dimmed ? 0.2 : 1,
                    transition: "opacity 0.16s ease",
                    cursor: "pointer",
                  }}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === node.id ? null : prev))}
                  onClick={() => onSelect(node.serviceId)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect(node.serviceId);
                    }
                  }}
                >
                  {/* Card surface */}
                  <rect
                    x={0}
                    y={0}
                    width={FIBER_NW}
                    height={FIBER_NH}
                    rx={8}
                    fill={isHovered || isSelected ? "#141416" : "#0f0f10"}
                    stroke={
                      isSelected
                        ? "#ededed"
                        : isHovered
                          ? "rgba(255,255,255,0.28)"
                          : "rgba(255,255,255,0.1)"
                    }
                    strokeWidth={isSelected || isHovered ? 1.35 : 1}
                  />

                  {/* Left anchor port dot */}
                  {node.col > 0 && (
                    <circle
                      cx={0}
                      cy={FIBER_NH / 2}
                      r={2.8}
                      fill={color}
                      stroke="#050505"
                      strokeWidth="1.2"
                    />
                  )}

                  {/* Right anchor port dot */}
                  {node.col < 4 && (
                    <circle
                      cx={FIBER_NW}
                      cy={FIBER_NH / 2}
                      r={2.8}
                      fill={color}
                      stroke="#050505"
                      strokeWidth="1.2"
                    />
                  )}

                  {/* Status dot */}
                  <circle
                    cx={14}
                    cy={21}
                    r={3.5}
                    fill={color}
                    className={svc.state === "LIVE" ? styles.liveDot : undefined}
                  />

                  {/* Title */}
                  <text
                    x={24}
                    y={24}
                    fill="#ededed"
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="system-ui, -apple-system, sans-serif"
                  >
                    {node.title.length > 18 ? `${node.title.slice(0, 17)}…` : node.title}
                  </text>

                  {/* Right-aligned live latency / state readout */}
                  <text
                    x={FIBER_NW - 10}
                    y={24}
                    textAnchor="end"
                    fill={svc.state === "LIVE" ? "#10b981" : color}
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {rightReadout}
                  </text>

                  {/* Monospace subtitle */}
                  <text
                    x={14}
                    y={44}
                    fill="#71717a"
                    fontSize="9.2"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {subtitle.length > 26 ? `${subtitle.slice(0, 25)}…` : subtitle}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Bottom-left minimal status legend */}
        <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-lg border border-white/[0.08] bg-[#0a0a0a]/90 px-2.5 py-1.5 font-mono text-[10px] text-[#a1a1aa] backdrop-blur-sm">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
            LIVE
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#f59e0b]" />
            STANDBY
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#f97316]" />
            DEGRADED
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#52525b]" />
            UNSET
          </span>
        </div>
      </div>
    </div>
  );
}
