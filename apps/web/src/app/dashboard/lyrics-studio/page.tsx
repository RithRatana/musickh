"use client";

import React, { useState } from "react";
import { ArrowRight, Clock, Copy, Download, FileText, Sparkles } from "lucide-react";
import { StudioToolShell } from "@/components/StudioToolShell";
import { StudioAiProviderSelector } from "@/components/StudioAiProviderSelector";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";

const SECTION_TAGS = ["[Intro]", "[Verse 1]", "[Pre-Chorus]", "[Chorus]", "[Verse 2]", "[Bridge]", "[Outro]"];

export default function LyricsStudioPage() {
  const { locale, t } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";

  const [songTitle, setSongTitle] = useState("");
  const [selectedAssistant, setSelectedAssistant] = useState("auto");
  const [lyrics, setLyrics] = useState(
    "[Intro]\n\n[Verse 1]\nរាត្រីស្ងប់ស្ងាត់មាត់ទន្លេមេគង្គ...\n\n[Chorus]\nសំឡេងតន្ត្រីរាំវង់សម័យថ្មី..."
  );
  const [intervalSec, setIntervalSec] = useState(4);

  const insertTag = (tag: string) => {
    setLyrics((prev) => (prev ? `${prev.trimEnd()}\n\n${tag}\n` : `${tag}\n`));
  };

  const applyLrcTimestamps = () => {
    let sec = 0;
    const formatted = lyrics
      .split("\n")
      .map((line) => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("[")) return line;
        const m = String(Math.floor(sec / 60)).padStart(2, "0");
        const s = String(sec % 60).padStart(2, "0");
        sec += intervalSec;
        return `[${m}:${s}.00] ${trimmed}`;
      })
      .join("\n");
    setLyrics(formatted);
    pushToast(isKm ? "បានបន្ថែមពេលវេលា LRC រួចរាល់" : "Applied LRC timing timestamps.", "success");
  };

  const cleanFormatting = () => {
    const cleaned = lyrics
      .split("\n")
      .map((l) => l.trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    setLyrics(cleaned);
    pushToast(isKm ? "បានរៀបចំទម្រង់ទំនុកច្រៀងស្អាត" : "Lyrics formatting cleaned.", "info");
  };

  const downloadFile = (ext: "txt" | "lrc") => {
    const blob = new Blob([lyrics], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(songTitle || "musickh_lyrics").replace(/\s+/g, "_")}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyLyrics = async () => {
    try {
      await navigator.clipboard.writeText(lyrics);
      pushToast(isKm ? "បានចម្លងទំនុកច្រៀង" : "Lyrics copied to clipboard.", "success");
    } catch {
      pushToast(isKm ? "មិនអាចចម្លងទៅ Clipboard បានទេ" : "Unable to copy to clipboard.", "error");
    }
  };

  const sendToMusicGenerator = () => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem(
        "musickh_draft_lyrics",
        JSON.stringify({ title: songTitle.trim(), lyrics })
      );
      window.location.href = "/create";
    }
  };

  return (
    <StudioToolShell
      title={isKm ? "ស្ទូឌីយោទំនុកច្រៀង (Lyrics Studio)" : "Lyrics Studio"}
      description={
        isKm
          ? "សរសេរ រៀបចំរចនាសម្ព័ន្ធ [Verse] [Chorus] កំណត់ពេលវេលា LRC និងនាំចេញទំនុកច្រៀងសម្រាប់ AI Music Studio។"
          : "Edit Khmer and English lyrics, format song structure tags, align LRC timestamps, and export for AI Music Studio."
      }
      icon={<FileText className="h-5 w-5" />}
      badgeText="Editor Live"
      actions={
        <button
          type="button"
          onClick={sendToMusicGenerator}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg btn-logo px-4 text-xs font-bold"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{isKm ? "ផ្ញើទៅ AI Music Studio" : "Send to AI Music Studio"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      }
    >
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 studio-panel rounded-xl p-5 space-y-4">
          <StudioAiProviderSelector
            mode="assistant"
            value={selectedAssistant}
            onChange={setSelectedAssistant}
            isKm={isKm}
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">
                {isKm ? "ចំណងជើងបទ" : "Song Title"}
              </label>
              <input
                type="text"
                value={songTitle}
                onChange={(e) => setSongTitle(e.target.value)}
                placeholder={isKm ? "រាត្រីមាត់ទន្លេមេគង្គ..." : "Mekong Midnight..."}
                className="w-full h-9 rounded-lg studio-input px-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">
                {isKm ? "គម្លាតពេល LRC (វិនាទី / ជួរ)" : "LRC Timing Step (sec/line)"}
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={intervalSec}
                onChange={(e) => setIntervalSec(Number(e.target.value))}
                className="w-full h-9 rounded-lg studio-input px-3 text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SECTION_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => insertTag(tag)}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[#B026FF] hover:border-[#B026FF]/50 transition"
              >
                + {tag}
              </button>
            ))}
          </div>

          <textarea
            rows={14}
            value={lyrics}
            onChange={(e) => setLyrics(e.target.value)}
            className="w-full rounded-xl studio-input p-4 text-sm leading-relaxed font-mono"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={cleanFormatting}
                className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold hover:border-[#B026FF]/40"
              >
                {isKm ? "រៀបទម្រង់ស្អាត" : "Clean Formatting"}
              </button>
              <button
                type="button"
                onClick={applyLrcTimestamps}
                className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold hover:border-[#B026FF]/40"
              >
                {isKm ? "ដាក់ពេល LRC" : "Add LRC Timing"}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copyLyrics}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-semibold hover:border-[#B026FF]/40"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{t("common.copy")}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadFile("txt")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-semibold hover:border-[#B026FF]/40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.TXT</span>
              </button>
              <button
                type="button"
                onClick={() => downloadFile("lrc")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg btn-logo px-3.5 text-xs font-bold"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.LRC</span>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div className="studio-panel rounded-xl p-5 space-y-3 border-dashed">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">
                {isKm ? "ជំនួយការទំនុកច្រៀង AI & បកប្រែ" : "AI Lyrics Assistant & Translation"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#B026FF]/10 border border-[#B026FF]/25 px-2 py-0.5 text-[10px] font-bold text-[#B026FF]">
                <Clock className="h-3 w-3" />
                LLM Required
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {isKm
                ? "មុខងារបង្កើតទំនុកច្រៀងស្វ័យប្រវត្តិ និងបកប្រែខ្មែរ/អង់គ្លេសដោយ AI តម្រូវឱ្យភ្ជាប់ LLM API ក្នុង Backend។ បច្ចុប្បន្នអ្នកអាចប្រើ Lyrics Editor, Formatting និង LRC Timing បានពេញលេញ។"
                : "Automated AI lyric co-writing and Khmer/English neural translation require connecting an LLM backend provider. Manual editing, structure formatting, and LRC timing alignment are fully live."}
            </p>
          </div>
        </div>
      </div>
    </StudioToolShell>
  );
}
