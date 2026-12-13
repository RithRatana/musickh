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
    <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <FileText className="h-3.5 w-3.5 text-[#C084FC]" />
          <h2 className="text-xs font-semibold text-white">
            {isKm ? "ទំនុកច្រៀង (Lyrics)" : "Lyrics"}
          </h2>
        </div>

        <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#080B18] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => onInstrumentalChange(false)}
            className={`px-2 py-0.5 rounded-md font-medium transition ${
              !instrumentalOnly ? "bg-[#9333EA] text-white" : "text-[#9D97BC] hover:text-white"
            }`}
          >
            {isKm ? "ទំនុកច្រៀង" : "Custom Lyrics"}
          </button>
          <button
            type="button"
            onClick={() => onInstrumentalChange(true)}
            className={`px-2 py-0.5 rounded-md font-medium transition ${
              instrumentalOnly ? "bg-[#9333EA] text-white" : "text-[#9D97BC] hover:text-white"
            }`}
          >
            {isKm ? "ភ្លេងសុទ្ធ" : "Instrumental"}
          </button>
        </div>
      </div>

      {instrumentalOnly ? (
        <div className="rounded-lg border border-dashed border-white/[0.1] bg-[#080B18]/60 px-3 py-3.5 text-center text-[11px] text-[#9D97BC]">
          {isKm
            ? "របៀបភ្លេងសុទ្ធត្រូវបានបើក — ទំនុកច្រៀងរបស់អ្នកត្រូវបានរក្សាទុក។"
            : "Instrumental mode active — your lyrics are preserved if you switch back."}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1">
            {SECTION_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => insertTag(tag)}
                className="rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-[10px] font-medium text-[#9D97BC] hover:border-[#A855F7]/40 hover:text-[#D8B4FE] transition"
              >
                + {tag}
              </button>
            ))}
            {lyrics.length > 0 && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="ml-auto inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-[#9D97BC] hover:text-[#FF8CE8] transition"
              >
                <Trash2 className="h-2.5 w-2.5" />
                <span>{isKm ? "លុប" : "Clear"}</span>
              </button>
            )}
          </div>

          <textarea
            rows={5}
            maxLength={maxLength}
            value={lyrics}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              isKm
                ? "[Verse 1]\nសរសេរទំនុកច្រៀងភាសាខ្មែរ ឬអង់គ្លេសនៅទីនេះ...\n\n[Chorus]\n..."
                : "[Verse 1]\nWrite your Khmer or English lyrics here...\n\n[Chorus]\n..."
            }
            className="w-full rounded-lg border border-white/[0.1] bg-[#080B18]/80 px-3 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#7E78A3] leading-relaxed resize-y min-h-[116px] focus:outline-none"
          />

          <div className="flex items-center justify-between text-[10px] text-[#7E78A3]">
            <span>
              {isKm ? "ប្រើស្លាក [Verse] [Chorus] ដើម្បីរៀបចំបទ" : "Use [Verse] [Chorus] tags to structure sections"}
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
