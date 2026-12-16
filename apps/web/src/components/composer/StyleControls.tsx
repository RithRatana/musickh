"use client";

import React from "react";
import { Guitar, Heart, Mic2, Music2 } from "lucide-react";

const GENRE_CHIPS = [
  "Khmer Pop",
  "Modern Romvong",
  "Kantrum",
  "Acoustic Ballad",
  "Lo-Fi Chill",
  "EDM / Club",
  "R&B / Soul",
  "Cinematic",
];

const MOOD_CHIPS = [
  { id: "Romantic", km: "មនោសញ្ចេតនា" },
  { id: "Uplifting", km: "សប្បាយរីករាយ" },
  { id: "Chill", km: "ស្រាលស្រទន់" },
  { id: "Energetic", km: "ស្វាហាប់" },
  { id: "Cinematic", km: "ភាពយន្ត" },
  { id: "Melancholic", km: "សោកសៅ" },
  { id: "Traditional", km: "ប្រពៃណីខ្មែរ" },
];

const VOCAL_TYPES = [
  { id: "female", en: "Female", km: "ស្រី" },
  { id: "male", en: "Male", km: "ប្រុស" },
  { id: "duet", en: "Duet", km: "ច្រៀងគូ" },
  { id: "instrumental", en: "Instrumental", km: "ភ្លេងសុទ្ធ" },
] as const;

const LANGUAGES = [
  { id: "Khmer", en: "Khmer", km: "ខ្មែរ" },
  { id: "English", en: "English", km: "អង់គ្លេស" },
  { id: "Khmer & English", en: "Bilingual", km: "ខ្មែរ + អង់គ្លេស" },
] as const;

const INSTRUMENT_CHIPS = [
  { id: "Roneat Ek", km: "រនាតឯក" },
  { id: "Piano", km: "ព្យាណូ" },
  { id: "Acoustic Guitar", km: "ហ្គីតា" },
  { id: "Drums", km: "ស្គរ" },
  { id: "Warm Bass", km: "បាស" },
  { id: "Strings", km: "ខ្សែវីយូឡុង" },
  { id: "Synth", km: "ស៊ីន (Synth)" },
  { id: "Khim", km: "ឃឹម" },
];

export function StyleSelector({
  genre,
  onGenreChange,
  excludeStyles,
  onExcludeChange,
  showExclude,
  isKm,
}: {
  genre: string;
  onGenreChange: (g: string) => void;
  excludeStyles: string;
  onExcludeChange: (v: string) => void;
  showExclude: boolean;
  isKm: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5 text-xs font-bold text-[#FAFAFA]">
        <Music2 className="h-3.5 w-3.5 text-[#B026FF]" />
        <span>{isKm ? "ប្រភេទ និងស្ទីលតន្ត្រី" : "Genre & Music Style"}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {GENRE_CHIPS.map((g) => {
          const active = genre.toLowerCase() === g.toLowerCase();
          return (
            <button
              key={g}
              type="button"
              onClick={() => onGenreChange(g)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                active
                  ? "border-[#B026FF] bg-[#B026FF]/15 text-[#D896FF]"
                  : "border-[#252D5C] bg-[#192044] text-[#A1A1AA] hover:border-[#B026FF]/35 hover:text-[#FAFAFA]"
              }`}
            >
              {g}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] text-[#A1A1AA] mb-1">
            {isKm ? "ប្រភេទតន្ត្រីផ្ទាល់ខ្លួន" : "Custom Genre / Subgenre"}
          </label>
          <input
            type="text"
            value={genre}
            onChange={(e) => onGenreChange(e.target.value)}
            className="w-full h-9 rounded-lg border border-[#252D5C] bg-[#0B0F21] px-3 text-xs text-[#FAFAFA]"
          />
        </div>
        {showExclude && (
          <div>
            <label className="block text-[11px] text-[#A1A1AA] mb-1">
              {isKm ? "ស្ទីលដែលមិនចង់បាន (Exclude)" : "Exclude Styles"}
            </label>
            <input
              type="text"
              value={excludeStyles}
              onChange={(e) => onExcludeChange(e.target.value)}
              placeholder={isKm ? "ឧ. heavy metal, screaming..." : "e.g. heavy distortion, harsh drums..."}
              className="w-full h-9 rounded-lg border border-[#252D5C] bg-[#0B0F21] px-3 text-xs text-[#FAFAFA] placeholder:text-[#71717A]"
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function MoodSelector({
  selected,
  onToggle,
  isKm,
}: {
  selected: string[];
  onToggle: (mood: string) => void;
  isKm: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-bold text-[#FAFAFA]">
        <Heart className="h-3.5 w-3.5 text-[#B026FF]" />
        <span>{isKm ? "អារម្មណ៍ (Mood)" : "Mood"}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {MOOD_CHIPS.map((m) => {
          const active = selected.includes(m.id);
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onToggle(m.id)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                active
                  ? "border-[#B026FF] bg-[#B026FF]/15 text-[#D896FF]"
                  : "border-[#252D5C] bg-[#192044] text-[#A1A1AA] hover:border-[#B026FF]/35 hover:text-[#FAFAFA]"
              }`}
            >
              {isKm ? m.km : m.id}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function VocalSelector({
  vocalType,
  onVocalTypeChange,
  songLanguage,
  onSongLanguageChange,
  isKm,
}: {
  vocalType: "female" | "male" | "duet" | "instrumental";
  onVocalTypeChange: (v: "female" | "male" | "duet" | "instrumental") => void;
  songLanguage: string;
  onSongLanguageChange: (lang: string) => void;
  isKm: boolean;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#FAFAFA]">
          <Mic2 className="h-3.5 w-3.5 text-[#B026FF]" />
          <span>{isKm ? "ប្រភេទសំឡេងច្រៀង" : "Vocal Type"}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {VOCAL_TYPES.map((v) => {
            const active = vocalType === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => onVocalTypeChange(v.id)}
                className={`h-8 rounded-lg border text-[11px] font-semibold transition ${
                  active
                    ? "border-[#B026FF] bg-[#B026FF]/15 text-[#D896FF]"
                    : "border-[#252D5C] bg-[#192044] text-[#A1A1AA] hover:border-[#B026FF]/35 hover:text-[#FAFAFA]"
                }`}
              >
                {isKm ? v.km : v.en}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-bold text-[#FAFAFA]">
          {isKm ? "ភាសាចម្រៀង" : "Vocal Language"}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {LANGUAGES.map((l) => {
            const active = songLanguage === l.id;
            return (
              <button
                key={l.id}
                type="button"
                disabled={vocalType === "instrumental"}
                onClick={() => onSongLanguageChange(l.id)}
                className={`h-8 rounded-lg border text-[11px] font-semibold transition disabled:opacity-40 ${
                  active && vocalType !== "instrumental"
                    ? "border-[#B026FF] bg-[#B026FF]/15 text-[#B026FF]"
                    : "border-[#252D5C] bg-[#192044] text-[#A1A1AA] hover:border-[#B026FF]/40 hover:text-[#FAFAFA]"
                }`}
              >
                {isKm ? l.km : l.en}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function InstrumentSelector({
  selected,
  onToggle,
  isKm,
}: {
  selected: string[];
  onToggle: (inst: string) => void;
  isKm: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-bold text-[#FAFAFA]">
        <Guitar className="h-3.5 w-3.5 text-[#B026FF]" />
        <span>{isKm ? "ឧបករណ៍ភ្លេង" : "Instruments"}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {INSTRUMENT_CHIPS.map((inst) => {
          const active = selected.includes(inst.id);
          return (
            <button
              key={inst.id}
              type="button"
              onClick={() => onToggle(inst.id)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                active
                  ? "border-[#B026FF] bg-[#B026FF]/15 text-[#B026FF]"
                  : "border-[#252D5C] bg-[#192044] text-[#A1A1AA] hover:border-[#B026FF]/40 hover:text-[#FAFAFA]"
              }`}
            >
              {isKm ? inst.km : inst.id}
            </button>
          );
        })}
      </div>
    </div>
  );
}
