"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Columns2,
  Columns3,
  Copy,
  FileText,
  Grid2x2,
  Maximize2,
  Minimize2,
  Music2,
  PenLine,
  Square,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StudioSelect } from "@/components/StudioSelect";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";

type LayoutMode = 1 | 2 | 3 | 4;

interface LyricPane {
  id: number;
  model: string;
  text: string;
}

interface LyricHistoryItem {
  id: string;
  topic: string;
  style: string;
  text: string;
  createdAt: string;
}

const MODEL_OPTIONS = [
  { value: "gemini-3.1-pro", label: "Gemini 3.1 Pro" },
  { value: "gpt-5.5", label: "GPT-5.5" },
  { value: "claude-opus-4.8", label: "Claude Opus 4.8" },
  { value: "grok-4.3", label: "Grok 4.3" },
];

const STYLE_OPTIONS = [
  { value: "Khmer Pop", label: "Khmer Pop" },
  { value: "Modern Romvong", label: "Modern Romvong" },
  { value: "Acoustic Ballad", label: "Acoustic Ballad" },
  { value: "Hip-Hop / Rap", label: "Hip-Hop / Rap" },
  { value: "R&B / Soul", label: "R&B / Soul" },
  { value: "Kantrum", label: "Kantrum" },
];

export default function LyricsStudioPage() {
  const router = useRouter();
  const { locale } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";

  const [layout, setLayout] = useState<LayoutMode>(1);
  const [fullscreenPane, setFullscreenPane] = useState<number | null>(null);
  const [panes, setPanes] = useState<LyricPane[]>([
    { id: 0, model: "gemini-3.1-pro", text: "" },
    { id: 1, model: "gpt-5.5", text: "" },
    { id: 2, model: "claude-opus-4.8", text: "" },
    { id: 3, model: "grok-4.3", text: "" },
  ]);

  const [topicPrompt, setTopicPrompt] = useState("");
  const [style, setStyle] = useState("Khmer Pop");
  const [lyricsLang, setLyricsLang] = useState<"km" | "en">(isKm ? "km" : "en");
  const [mood, setMood] = useState("romantic");
  const [generating, setGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [history, setHistory] = useState<LyricHistoryItem[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("musickh_lyrics_history_v1");
      if (raw) setHistory(JSON.parse(raw) as LyricHistoryItem[]);
    } catch {
      // ignore
    }
  }, []);

  const saveHistory = (items: LyricHistoryItem[]) => {
    setHistory(items);
    try {
      localStorage.setItem("musickh_lyrics_history_v1", JSON.stringify(items.slice(0, 20)));
    } catch {
      // ignore
    }
  };

  const visiblePanes =
    fullscreenPane !== null
      ? panes.filter((p) => p.id === fullscreenPane)
      : panes.slice(0, layout);

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!topicPrompt.trim()) {
      pushToast(isKm ? "សូមបញ្ចូលប្រធានបទ ឬគំនិតបទ" : "Enter a prompt to generate lyrics.", "error");
      return;
    }
    setGenerating(true);
    try {
      const targets = panes.slice(0, layout);
      const results = await Promise.all(
        targets.map(async (pane, idx) => {
          const res = await fetch("/api/studio/generate-lyrics", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              topic: topicPrompt.trim(),
              title: topicPrompt.trim().slice(0, 48),
              style,
              mood,
              language: lyricsLang,
              length: "full",
              variant: idx + 1,
              model: pane.model,
            }),
          });
          const data = (await res.json()) as { lyrics?: string; error?: string };
          if (!res.ok || !data.lyrics) {
            throw new Error(data.error || "Failed to generate lyrics");
          }
          return { id: pane.id, text: data.lyrics };
        })
      );

      setPanes((prev) =>
        prev.map((p) => {
          const match = results.find((r) => r.id === p.id);
          return match ? { ...p, text: match.text } : p;
        })
      );

      if (results[0]?.text) {
        const nextHist: LyricHistoryItem = {
          id: `${Date.now()}`,
          topic: topicPrompt.trim(),
          style,
          text: results[0].text,
          createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        saveHistory([nextHist, ...history]);
      }

      pushToast(
        isKm ? "បានបង្កើតទំនុកច្រៀងដោយ AI រួចរាល់" : "AI lyrics generated!",
        "success"
      );
    } catch (err: unknown) {
      pushToast(
        err instanceof Error ? err.message : isKm ? "មិនអាចបង្កើតទំនុកច្រៀងបានទេ" : "Unable to generate lyrics",
        "error"
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (pane: LyricPane) => {
    if (!pane.text.trim()) return;
    await navigator.clipboard.writeText(pane.text);
    setCopiedId(pane.id);
    setTimeout(() => setCopiedId(null), 1400);
  };

  const handleSendToMusicStudio = (pane: LyricPane) => {
    if (!pane.text.trim()) return;
    sessionStorage.setItem(
      "musickh_draft_lyrics",
      JSON.stringify({
        title: topicPrompt.trim().slice(0, 60) || "Untitled Song",
        lyrics: pane.text,
      })
    );
    router.push("/ai-music");
  };

  const gridClass =
    fullscreenPane !== null || layout === 1
      ? "grid-cols-1"
      : layout === 2
        ? "grid-cols-1 lg:grid-cols-2"
        : layout === 3
          ? "grid-cols-1 lg:grid-cols-3"
          : "grid-cols-1 lg:grid-cols-2 lg:grid-rows-2";

  return (
    <AppShell>
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row lg:h-full lg:overflow-hidden">
        {/* LEFT PANE: Layout Switcher + Settings + History */}
        <aside className="w-full lg:w-[260px] shrink-0 lg:border-r lg:border-white/[0.06] flex flex-col min-h-0 overflow-hidden">
          <div className="p-3.5 border-b border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between">
              <h1 className="text-xs font-semibold text-white flex items-center gap-2">
                <PenLine className="h-3.5 w-3.5 text-[#C084FC]" />
                <span>{isKm ? "ស្ទូឌីយោទំនុកច្រៀង AI" : "AI Lyrics Generator"}</span>
              </h1>
            </div>

            {/* 1 / 2 / 3 / 4 Pane Layout Switcher */}
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { mode: 1 as LayoutMode, icon: Square, label: "1 Pane" },
                  { mode: 2 as LayoutMode, icon: Columns2, label: "2 Columns" },
                  { mode: 3 as LayoutMode, icon: Columns3, label: "3 Columns" },
                  { mode: 4 as LayoutMode, icon: Grid2x2, label: "2x2 Grid" },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = layout === item.mode && fullscreenPane === null;
                return (
                  <button
                    key={item.mode}
                    type="button"
                    title={item.label}
                    onClick={() => {
                      setFullscreenPane(null);
                      setLayout(item.mode);
                    }}
                    className={`h-8 rounded-lg border flex items-center justify-center transition-colors ${
                      active
                        ? "border-[#A855F7]/50 bg-[#9333EA]/20 text-white"
                        : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:border-white/[0.16] hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <StudioSelect
                value={style}
                onChange={setStyle}
                options={STYLE_OPTIONS}
                triggerClassName="!h-8 !px-2 text-[11px]"
                minMenuWidth={0}
              />
              <StudioSelect
                value={lyricsLang}
                onChange={(v) => setLyricsLang(v as "km" | "en")}
                options={[
                  { value: "km", label: isKm ? "ភាសាខ្មែរ" : "Khmer" },
                  { value: "en", label: isKm ? "អង់គ្លេស" : "English" },
                ]}
                triggerClassName="!h-8 !px-2 text-[11px]"
                minMenuWidth={0}
              />
            </div>

            <StudioSelect
              value={mood}
              onChange={setMood}
              options={[
                { value: "romantic", label: isKm ? "មនោសញ្ចេតនា (Romantic)" : "Romantic" },
                { value: "sad", label: isKm ? "កំសត់ (Melancholy)" : "Melancholy / Sad" },
                { value: "happy", label: isKm ? "សប្បាយរីករាយ (Upbeat)" : "Upbeat / Party" },
                { value: "motivational", label: isKm ? "លើកទឹកចិត្ត (Inspiring)" : "Inspiring" },
              ]}
              triggerClassName="!h-8 !px-2.5 text-[11px]"
              minMenuWidth={0}
            />
          </div>

          {/* History List */}
          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>{isKm ? "ប្រវត្តិទំនុកច្រៀង" : "History"}</span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => saveHistory([])}
                  className="text-[10px] text-slate-500 hover:text-rose-300"
                >
                  {isKm ? "សម្អាត" : "Clear"}
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="py-10 text-center space-y-1.5">
                <FileText className="h-5 w-5 text-slate-600 mx-auto" />
                <div className="text-[11px] text-slate-400">
                  {isKm ? "មិនទាន់មានព្រាងទំនុកច្រៀងទេ" : "No drafts yet."}
                </div>
                <div className="text-[10px] text-slate-500">
                  {isKm ? "សរសេរគំនិតខាងក្រោមដើម្បីចាប់ផ្ដើម!" : "Start prompting below!"}
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="group rounded-lg border border-white/[0.06] bg-white/[0.02] hover:border-white/[0.16] p-2.5 transition-colors flex items-start justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setPanes((prev) =>
                          prev.map((p, idx) => (idx === 0 ? { ...p, text: item.text } : p))
                        )
                      }
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="text-[11px] font-medium text-slate-200 truncate">{item.topic}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {item.style} · {item.createdAt}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => saveHistory(history.filter((h) => h.id !== item.id))}
                      className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-300 transition-opacity"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT PANE: Multi-Model Lyric Grid + Bottom Prompt Bar */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          <div className={`flex-1 min-h-0 grid ${gridClass} gap-3 p-3.5 overflow-y-auto studio-scroll`}>
            {visiblePanes.map((pane) => (
              <div
                key={pane.id}
                className="flex flex-col min-h-[240px] rounded-lg border border-white/[0.06] bg-white/[0.015] hover:border-white/[0.14] transition-colors overflow-hidden"
              >
                <div className="shrink-0 px-3 py-2 border-b border-white/[0.06] flex items-center justify-between gap-2">
                  <StudioSelect
                    value={pane.model}
                    onChange={(v) =>
                      setPanes((prev) =>
                        prev.map((p) => (p.id === pane.id ? { ...p, model: v } : p))
                      )
                    }
                    options={MODEL_OPTIONS}
                    className="w-fit shrink-0"
                    triggerClassName="!h-7 !px-2.5 !gap-1.5 text-[11px] whitespace-nowrap"
                    minMenuWidth={0}
                  />

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleCopy(pane)}
                      disabled={!pane.text.trim()}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.06] bg-white/[0.02] hover:border-white/[0.16] px-2 text-[11px] text-slate-300 hover:text-white disabled:opacity-35 transition-colors"
                    >
                      {copiedId === pane.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendToMusicStudio(pane)}
                      disabled={!pane.text.trim()}
                      title={isKm ? "បញ្ជូនទៅ Music Studio" : "Send to Music Studio"}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.06] bg-white/[0.02] hover:border-white/[0.16] px-2 text-[11px] text-[#D8B4FE] hover:text-white disabled:opacity-35 transition-colors"
                    >
                      <Music2 className="h-3 w-3" />
                      <span className="hidden sm:inline">{isKm ? "បង្កើតភ្លេង" : "Use"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFullscreenPane((cur) => (cur === pane.id ? null : pane.id))
                      }
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.06] bg-white/[0.02] hover:border-white/[0.16] text-slate-300 hover:text-white transition-colors"
                      title={fullscreenPane === pane.id ? "Exit Fullscreen" : "Fullscreen"}
                    >
                      {fullscreenPane === pane.id ? (
                        <Minimize2 className="h-3 w-3" />
                      ) : (
                        <Maximize2 className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>

                <textarea
                  value={pane.text}
                  onChange={(e) =>
                    setPanes((prev) =>
                      prev.map((p) => (p.id === pane.id ? { ...p, text: e.target.value } : p))
                    )
                  }
                  placeholder={
                    isKm
                      ? "រង់ចាំគំនិតរបស់អ្នក ឬសរសេរទំនុកច្រៀងផ្ទាល់នៅទីនេះ..."
                      : "Awaiting your prompt — or type your lyrics directly here..."
                  }
                  className="flex-1 w-full resize-none bg-transparent p-3.5 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:outline-none studio-scroll"
                />
              </div>
            ))}
          </div>

          {/* Bottom Prompt Bar */}
          <form
            onSubmit={handleGenerate}
            className="shrink-0 px-3.5 py-3 border-t border-white/[0.06] flex items-center gap-2"
          >
            <input
              type="text"
              value={topicPrompt}
              onChange={(e) => setTopicPrompt(e.target.value)}
              placeholder={
                isKm
                  ? "សរសេរគំនិត ឬប្រធានបទដើម្បីបង្កើតទំនុកច្រៀង..."
                  : "Prompt to generate lyrics..."
              }
              className="flex-1 h-9 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 text-xs text-white placeholder:text-slate-500 focus:border-white/[0.2] focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={generating || !topicPrompt.trim()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#9333EA] hover:bg-[#A855F7] px-4 text-xs font-semibold text-white transition-all active:scale-[0.98] disabled:opacity-45 shrink-0"
            >
              <PenLine className="h-3.5 w-3.5" />
              <span>
                {generating
                  ? isKm
                    ? "កំពុងសរសេរ..."
                    : "Generating..."
                  : isKm
                    ? `បង្កើត (${layout})`
                    : `Generate${layout > 1 ? ` · ${layout}` : ""}`}
              </span>
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
