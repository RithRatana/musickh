"use client";

import React from "react";
import { RotateCcw, Sparkles, Trash2 } from "lucide-react";

export function ModeSwitcher({
  mode,
  onChange,
  isKm,
}: {
  mode: "simple" | "custom";
  onChange: (mode: "simple" | "custom") => void;
  isKm: boolean;
}) {
  return (
    <div
      role="tablist"
      aria-label={isKm ? "របៀបបង្កើតតន្ត្រី" : "Composer mode"}
      className="inline-flex rounded-lg border border-white/[0.08] bg-[#080B18] p-0.5 text-[11px] shrink-0"
    >
      <button
        type="button"
        role="tab"
        aria-selected={mode === "simple"}
        onClick={() => onChange("simple")}
        className={`px-2.5 py-1 rounded-md font-semibold transition-all duration-150 ${
          mode === "simple"
            ? "bg-[#9333EA] text-white"
            : "text-[#9D97BC] hover:text-white"
        }`}
      >
        {isKm ? "សាមញ្ញ" : "Simple"}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === "custom"}
        onClick={() => onChange("custom")}
        className={`px-2.5 py-1 rounded-md font-semibold transition-all duration-150 ${
          mode === "custom"
            ? "bg-[#9333EA] text-white"
            : "text-[#9D97BC] hover:text-white"
        }`}
      >
        {isKm ? "កំណត់ផ្ទាល់" : "Custom"}
      </button>
    </div>
  );
}

const EXAMPLE_PROMPTS_EN = [
  "Warm modern Khmer Pop ballad with expressive piano, gentle acoustic guitar, soft lo-fi percussion, 92 BPM, intimate sunset mood",
  "Upbeat contemporary Romvong fusion with crisp Roneat Ek melodies, deep studio bass, bright synths, festive Phnom Penh night energy, 108 BPM",
  "Cinematic ambient instrumental with lush orchestral strings, delicate khim plucks, airy reverb, emotional film-score build, 84 BPM",
  "Energetic electronic Kantrum remix vibe with punchy four-on-the-floor drums, sparkling arpeggios, festival drop, 124 BPM",
];

const EXAMPLE_PROMPTS_KM = [
  "ប៉ុបខ្មែរមនោសញ្ចេតនាកក់ក្ដៅ លេងព្យាណូ និងហ្គីតាអាគូស្ទីក សំឡេងស្គរស្រាលៗ 92 BPM បរិយាកាសពេលថ្ងៃលិច",
  "រាំវង់សម័យថ្មីបែប Fusion មានរនាតឯកច្បាស់ បាសស្ទូឌីយ៉ូណែន និងសំឡេង Synth សប្បាយរីករាយ 108 BPM",
  "ភ្លេងសុទ្ធបែបភាពយន្ត លាយខ្សែវីយូឡុង ឃឹមខ្មែរ និងសំឡេង Ambient ទន់ភ្លន់ 84 BPM",
  "កន្ទ្រឹមអេឡិចត្រូនិកស្វាហាប់ ចង្វាក់ស្គរខ្លាំង និងសំឡេង Synth ទំនើប 124 BPM",
];

export function PromptComposer({
  value,
  onChange,
  maxLength = 1200,
  mode,
  isKm,
  onSubmitShortcut,
}: {
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  mode: "simple" | "custom";
  isKm: boolean;
  onSubmitShortcut?: () => void;
}) {
  const [exampleIdx, setExampleIdx] = React.useState(0);
  const examples = isKm ? EXAMPLE_PROMPTS_KM : EXAMPLE_PROMPTS_EN;

  const handleInspire = () => {
    const nextIdx = (exampleIdx + 1) % examples.length;
    setExampleIdx(nextIdx);
    onChange(examples[nextIdx]);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="studio-prompt-composer" className="text-xs font-semibold text-white flex items-center gap-1.5 min-w-0">
          <Sparkles className="h-3.5 w-3.5 text-[#C084FC] shrink-0" />
          <span className="truncate">
            {mode === "simple"
              ? isKm ? "ពិពណ៌នាបទចម្រៀង" : "Song Description"
              : isKm ? "ស្ទីល និងទិសដៅសំឡេង" : "Style & Sound Direction"}
          </span>
        </label>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInspire}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 text-[11px] font-medium text-[#D8B4FE] hover:border-white/[0.18] hover:bg-white/[0.04] transition"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{isKm ? "ឧទាហរណ៍" : "Inspire"}</span>
          </button>
          {value.length > 0 && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 text-[11px] font-medium text-[#9D97BC] hover:text-[#FF8CE8] hover:border-pink-500/30 transition"
              aria-label={isKm ? "លុបការពិពណ៌នា" : "Clear prompt"}
            >
              <Trash2 className="h-3 w-3" />
              <span>{isKm ? "លុប" : "Clear"}</span>
            </button>
          )}
        </div>
      </div>

      <textarea
        id="studio-prompt-composer"
        rows={6}
        maxLength={maxLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && onSubmitShortcut) {
            e.preventDefault();
            onSubmitShortcut();
          }
        }}
        placeholder={examples[exampleIdx]}
        className="w-full min-h-[168px] rounded-xl border border-white/[0.10] bg-[#080B18]/80 px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#7E78A3] leading-relaxed resize-y hover:border-white/[0.18] focus:border-[#A855F7]/40 focus:outline-none transition"
      />

      <div className="flex items-center justify-between text-[10px] text-[#7E78A3]">
        <span>{isKm ? "⌘/Ctrl + Enter ដើម្បីបង្កើត" : "⌘/Ctrl + Enter to generate"}</span>
        <span className={`tabular-nums font-medium ${value.length > maxLength * 0.9 ? "text-[#FF8CE8]" : ""}`}>
          {value.length} / {maxLength}
        </span>
      </div>
    </div>
  );
}
