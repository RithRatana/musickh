"use client";

import React from "react";
import { FileText, Trash2 } from "lucide-react";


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

  return (
    <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <FileText className="h-3.5 w-3.5 text-[#C084FC]" />
          <h2 className="text-xs font-semibold text-white">
            {isKm ? "ទំនុកច្រៀង (Lyrics)" : "Lyrics"}
          </h2>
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
          {lyrics.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onChange("")}
                className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] text-[#9D97BC] hover:border-white/[0.18] hover:text-[#FAFAFA] transition"
              >
                <Trash2 className="h-3 w-3" />
                <span>{isKm ? "លុប" : "Clear"}</span>
              </button>
            </div>
          )}

          <textarea
            rows={8}
            maxLength={maxLength}
            value={lyrics}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              isKm
                ? "[Verse 1]\nសរសេរទំនុកច្រៀងភាសាខ្មែរ ឬអង់គ្លេសនៅទីនេះ...\n\n[Chorus]\n..."
                : "[Verse 1]\nWrite your Khmer or English lyrics here...\n\n[Chorus]\n..."
            }
            className="w-full min-h-[200px] rounded-xl border border-white/[0.10] bg-[#080B18]/80 px-3.5 py-2.5 text-xs text-[#FAFAFA] placeholder:text-[#7E78A3] leading-relaxed resize-y hover:border-white/[0.18] focus:border-[#A855F7]/40 focus:outline-none transition"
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
