"use client";

import React, { useEffect, useState } from "react";
import { Cpu, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface StudioProviderSelectorProps {
  mode: "music" | "assistant";
  value: string;
  onChange: (slug: string) => void;
  instrumental?: boolean;
  language?: string;
  isKm: boolean;
}

/**
 * Server-driven Studio Provider Selector.
 *
 * Studio Visibility Policy:
 * - Default (Music): displays ONLY `AI MusicKH` when no external engines are enabled.
 * - Default (Assistant): hidden (`null`) when no external AI assistants are enabled.
 * - Future Expansion: automatically reveals enabled, tested, capability-matched
 *   external providers as soon as Admin activates them in Admin Console.
 */
export function StudioAiProviderSelector({
  mode,
  value,
  onChange,
  instrumental = false,
  language = "km",
  isKm,
}: StudioProviderSelectorProps) {
  const [items, setItems] = useState<any[]>([]);
  const [hasExternal, setHasExternal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const url =
      mode === "music"
        ? `/studio/music-engines/available?instrumental=${instrumental ? "true" : "false"}&language=${encodeURIComponent(language)}`
        : "/studio/assistants/available";

    apiFetch<{ items: any[]; has_external_engines?: boolean }>(url)
      .then((res) => {
        if (!active) return;
        const list = res.items || [];
        setItems(list);
        setHasExternal(Boolean(res.has_external_engines));
        if (value !== "auto" && !list.some((item) => item.slug === value)) {
          onChange("auto");
        }
      })
      .catch(() => {
        if (active) {
          setItems([]);
          setHasExternal(false);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode, instrumental, language, value, onChange]);

  // Assistant mode: hide completely until Admin enables at least one verified external provider
  if (mode === "assistant") {
    if (loading || items.length === 0) return null;
  }

  // Music mode default policy: show ONLY AI MusicKH cleanly when no external engines are enabled
  if (mode === "music" && !hasExternal) {
    const primary = items[0];
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Cpu className="h-4 w-4 text-[#B026FF] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-[var(--text-primary)] truncate">
              {primary?.name || "AI MusicKH"}
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">
              {isKm ? "ប្រព័ន្ធ AI Music ផ្ទាល់របស់ MusicKH" : "MusicKH Native AI Music Engine"}
            </div>
          </div>
        </div>
        <span className="rounded-md bg-[#B026FF]/10 border border-[#B026FF]/25 px-2 py-0.5 text-[10px] font-bold text-[#B026FF] shrink-0">
          AI MusicKH
        </span>
      </div>
    );
  }

  const selectedObj = items.find((i) => i.slug === value);

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] inline-flex items-center gap-1.5">
          {mode === "music" ? (
            <Cpu className="h-3.5 w-3.5 text-[#B026FF]" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 text-[#B026FF]" />
          )}
          <span>
            {mode === "music"
              ? isKm
                ? "ម៉ាស៊ីនបង្កើតតន្ត្រី AI"
                : "AI Music Engine"
              : isKm
              ? "AI ជំនួយការ"
              : "AI Assistant"}
          </span>
        </label>
        <span className="text-[10px] text-[var(--text-muted)]">
          {items.length} {isKm ? "អាចប្រើបាន" : "available"}
        </span>
      </div>

      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-9 rounded-lg studio-input px-2.5 text-xs font-medium"
      >
        <option value="auto">
          {isKm ? "ជ្រើសរើសស្វ័យប្រវត្តិ (Auto Select)" : "Auto Select (Recommended)"}
        </option>
        {items.map((item) => (
          <option key={item.slug} value={item.slug}>
            {item.name}
            {mode === "music" && item.credits_per_generation !== undefined
              ? ` · ${item.credits_per_generation} ${isKm ? "ក្រេឌីត" : "credits"}`
              : ""}
          </option>
        ))}
      </select>

      {mode === "music" && selectedObj && (
        <div className="flex flex-wrap gap-1.5 text-[10px] text-[var(--text-muted)]">
          <span className="rounded-md border border-[var(--border-subtle)] px-1.5 py-0.5">
            {selectedObj.supports_vocals ? (isKm ? "មានសំឡេងច្រៀង" : "Vocals") : isKm ? "ភ្លេងសុទ្ធ" : "Instrumental"}
          </span>
          <span className="rounded-md border border-[var(--border-subtle)] px-1.5 py-0.5">
            Max {selectedObj.max_duration_seconds}s
          </span>
        </div>
      )}
    </div>
  );
}
