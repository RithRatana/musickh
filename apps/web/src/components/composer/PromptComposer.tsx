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
      className="inline-flex rounded-xl border border-[#252D5C] bg-[#0B0F21] p-1 text-xs shrink-0"
    >
      <button
        type="button"
        role="tab"
        aria-selected={mode === "simple"}
        onClick={() => onChange("simple")}
        className={`px-3.5 py-1.5 rounded-lg font-semibold transition-all duration-150 ${
          mode === "simple"
            ? "bg-[#B026FF] text-white shadow-sm shadow-[#B026FF]/30"
            : "text-[#A1A1AA] hover:text-[#FAFAFA]"
        }`}
      >
        {isKm ? "សាមញ្ញ (Simple)" : "Simple"}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === "custom"}
        onClick={() => onChange("custom")}
        className={`px-3.5 py-1.5 rounded-lg font-semibold transition-all duration-150 ${
          mode === "custom"
            ? "bg-[#B026FF] text-white shadow-sm shadow-[#B026FF]/30"
            : "text-[#A1A1AA] hover:text-[#FAFAFA]"
        }`}
      >
        {isKm ? "កម្រិតខ្ពស់ (Custom)" : "Custom"}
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
    <div className="rounded-xl border border-[#252D5C] bg-[#121733] p-4 sm:p-5 space-y-3 transition-colors">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <label htmlFor="studio-prompt-composer" className="text-sm font-bold text-[#FAFAFA] flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#B026FF]" />
            <span>
              {mode === "simple"
                ? isKm ? "ពិពណ៌នាបទចម្រៀងដែលអ្នកចង់បង្កើត" : "Describe the song you want to create"
                : isKm ? "ការពិពណ៌នាសំឡេង និងស្ទីលភ្លេង" : "Music Style & Sound Direction"}
            </span>
          </label>
          <p className="text-xs text-[#A1A1AA]">
            {mode === "simple"
              ? isKm
                ? "សរសេរគំនិត អារម្មណ៍ ឧបករណ៍ភ្លេង និងចង្វាក់ដោយភាសាធម្មជាតិ។"
                : "Describe the vibe, instruments, vocal energy, and tempo in natural language."
              : isKm
                ? "បញ្ជាក់ស្ទីលភ្លេង ឧបករណ៍ និងបរិយាកាសផលិតកម្មឱ្យបានច្បាស់លាស់។"
                : "Combine genres, textures, instrumentation, and production details."}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleInspire}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#252D5C] bg-[#192044] px-2.5 text-[11px] font-semibold text-[#D896FF] hover:border-[#B026FF]/40 hover:bg-[#B026FF]/10 transition"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{isKm ? "ឧទាហរណ៍ថ្មី" : "Inspire"}</span>
          </button>
          {value.length > 0 && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#252D5C] bg-[#192044] px-2.5 text-[11px] font-medium text-[#A1A1AA] hover:text-[#FF8CE8] hover:border-[#FF2BD6]/35 transition"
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
        rows={mode === "simple" ? 5 : 4}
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
        className="w-full rounded-xl border border-[#252D5C] bg-[#0B0F21] px-4 py-3 text-sm text-[#FAFAFA] placeholder:text-[#71717A] leading-relaxed resize-y min-h-[112px] focus:outline-none"
      />

      <div className="flex items-center justify-between text-[11px] text-[#71717A]">
        <span>{isKm ? "ចុច ⌘/Ctrl + Enter ដើម្បីបង្កើតភ្លាម" : "Press ⌘/Ctrl + Enter to generate"}</span>
        <span className={`tabular-nums font-medium ${value.length > maxLength * 0.9 ? "text-[#FF8CE8]" : ""}`}>
          {value.length} / {maxLength}
        </span>
      </div>
    </div>
  );
}
