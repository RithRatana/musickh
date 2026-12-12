"use client";

import React from "react";
import { FileText, Trash2 } from "lucide-react";

const SECTION_TAGS = [
  "[Intro]",
  "[Verse 1]",
  "[Pre-Chorus]",
  "[Chorus]",
  "[Verse 2]",
  "[Bridge]",
  "[Final Chorus]",
  "[Outro]",
];

export function LyricsEditor({
  lyrics,
  onChange,
  instrumentalOnly,
  onInstrumentalChange,
  maxLength = 1500,
  isKm,
}: {
  lyrics: string;
  onChange: (lyrics: string) => void;
  instrumentalOnly: boolean;
  onInstrumentalChange: (next: boolean) => void;
  maxLength?: number;
  isKm: boolean;
}) {
  const insertTag = (tag: string) => {
    onChange(lyrics ? `${lyrics.trimEnd()}\n\n${tag}\n` : `${tag}\n`);
  };

  return (
    <div className="rounded-xl border border-[#252D5C] bg-[#121733] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#B026FF]" />
          <h2 className="text-sm font-bold text-[#FAFAFA]">
            {isKm ? "ទំនុកច្រៀង (Lyrics)" : "Lyrics Editor"}
          </h2>
        </div>

        <div className="inline-flex rounded-lg border border-[#252D5C] bg-[#0B0F21] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => onInstrumentalChange(false)}
            className={`px-2.5 py-1 rounded-md font-semibold transition ${
              !instrumentalOnly ? "bg-[#B026FF] text-white" : "text-[#A1A1AA] hover:text-[#FAFAFA]"
            }`}
          >
            {isKm ? "ទំនុកច្រៀងផ្ទាល់ខ្លួន" : "Custom Lyrics"}
          </button>
          <button
            type="button"
            onClick={() => onInstrumentalChange(true)}
            className={`px-2.5 py-1 rounded-md font-semibold transition ${
              instrumentalOnly ? "bg-[#B026FF] text-white" : "text-[#A1A1AA] hover:text-[#FAFAFA]"
            }`}
          >
            {isKm ? "ភ្លេងសុទ្ធ (Instrumental)" : "Instrumental"}
          </button>
        </div>
      </div>

      {instrumentalOnly ? (
        <div className="rounded-xl border border-dashed border-[#252D5C] bg-[#0B0F21] px-4 py-5 text-center text-xs text-[#A1A1AA]">
          {isKm
            ? "របៀបភ្លេងសុទ្ធត្រូវបានបើក — ទំនុកច្រៀងរបស់អ្នកត្រូវបានរក្សាទុក ប្រសិនបើអ្នកប្ដូរត្រឡប់មកវិញ។"
            : "Instrumental mode active — your written lyrics are preserved if you switch back."}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            {SECTION_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => insertTag(tag)}
                className="rounded-lg border border-[#252D5C] bg-[#192044] px-2 py-1 text-[11px] font-semibold text-[#A1A1AA] hover:border-[#B026FF]/40 hover:text-[#D896FF] transition"
              >
                + {tag}
              </button>
            ))}
            {lyrics.length > 0 && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-[#252D5C] bg-[#192044] px-2 py-1 text-[11px] text-[#A1A1AA] hover:text-[#FF8CE8] transition"
              >
                <Trash2 className="h-3 w-3" />
                <span>{isKm ? "លុប" : "Clear"}</span>
              </button>
            )}
          </div>

          <textarea
            rows={6}
            maxLength={maxLength}
            value={lyrics}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              isKm
                ? "[Verse 1]\nសរសេរទំនុកច្រៀងភាសាខ្មែរ ឬអង់គ្លេសនៅទីនេះ...\n\n[Chorus]\n..."
                : "[Verse 1]\nWrite your Khmer or English lyrics here...\n\n[Chorus]\n..."
            }
            className="w-full rounded-xl border border-[#252D5C] bg-[#0B0F21] px-4 py-3 text-xs sm:text-sm text-[#FAFAFA] placeholder:text-[#71717A] leading-relaxed resize-y min-h-[140px] focus:outline-none"
          />

          <div className="flex items-center justify-between text-[11px] text-[#71717A]">
            <span>
              {isKm ? "ប្រើស្លាក [Verse] [Chorus] ដើម្បីរៀបចំរចនាសម្ព័ន្ធបទ" : "Use [Verse] [Chorus] tags to structure sections"}
            </span>
            <span className="tabular-nums">
              {lyrics.length} / {maxLength}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
