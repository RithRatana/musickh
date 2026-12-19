"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Film,
  ImagePlus,
  Music2,
  Sparkles,
  Type,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell/AppShell";
import { useI18n } from "@/i18n/I18nProvider";

type VideoMode = "text" | "image" | "lyrics";
type AspectRatio = "16:9" | "9:16" | "1:1";
type DurationSec = 5 | 10;
type Resolution = "720p" | "1080p";

const ASPECT_RATIOS: AspectRatio[] = ["16:9", "9:16", "1:1"];
const DURATIONS: DurationSec[] = [5, 10];
const RESOLUTIONS: Resolution[] = ["720p", "1080p"];

const MOOD_CHIPS = [
  {
    id: "phnom-penh",
    km: "ភ្នំពេញរាត្រី",
    en: "Phnom Penh Night",
    promptKm: "ទេសភាពទីក្រុងភ្នំពេញពេលយប់ ពន្លឺភ្លើងឆ្លុះលើផ្លូវសើម ចលនាកាមេរ៉ារំកិលយឺតៗ",
    promptEn: "Phnom Penh skyline at night, soft neon reflections on wet streets, slow cinematic aerial glide",
  },
  {
    id: "angkor",
    km: "អង្គរថ្ងៃរះ",
    en: "Angkor Sunrise",
    promptKm: "ថ្ងៃរះពណ៌មាសលើប្រាសាទអង្គរវត្ត អ័ព្ទស្តើងៗរសាត់យឺតៗ ពន្លឺព្រឹកដ៏កក់ក្តៅ",
    promptEn: "Golden sunrise mist drifting softly over Angkor temple silhouettes, warm morning light",
  },
  {
    id: "rainy",
    km: "ភ្លៀងរ៉ូមែនទិក",
    en: "Rainy Mood",
    promptKm: "តំណក់ភ្លៀងស្រក់លើកញ្ចក់បង្អួចពេលយប់ ពន្លឺភ្លើងទីក្រុងព្រាលៗ អារម្មណ៍ស្ងប់ស្ងាត់",
    promptEn: "Soft raindrops falling on a night window with warm blurred city lights and a calm mood",
  },
  {
    id: "stage",
    km: "ឆាកតន្ត្រី",
    en: "Live Stage",
    promptKm: "ឆាកប្រគំតន្ត្រីដ៏រស់រវើក ពន្លឺភ្លើងស្វាយចាំងភ្លឺ កាមេរ៉ាបង្វិលយឺតៗជុំវិញមីក្រូហ្វូន",
    promptEn: "Atmospheric live concert stage with glowing violet spotlights orbiting slowly around a microphone",
  },
  {
    id: "beach",
    km: "សមុទ្រថ្ងៃលិច",
    en: "Sunset Beach",
    promptKm: "រលកសមុទ្រស្ងប់ស្ងាត់ឆ្លុះពន្លឺថ្ងៃលិចពណ៌ទឹកក្រូច និងស្វាយ ខ្យល់បក់ស្រាលៗ",
    promptEn: "Calm ocean waves reflecting pastel orange and violet sunset skies in gentle slow motion",
  },
  {
    id: "neon",
    km: "ភ្លើងនេអុង",
    en: "Neon Lights",
    promptKm: "ផ្លូវតូចពេលយប់ពោរពេញដោយពន្លឺភ្លើងនេអុងភ្លឺចែងចាំង កាមេរ៉ារុញចូលយឺតៗ",
    promptEn: "Rain-slicked city street bathed in glowing violet and cyan neon lights, smooth camera push-in",
  },
] as const;

export default function AiVideoStudioPage() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [mode, setMode] = useState<VideoMode>("text");
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<AspectRatio>("16:9");
  const [duration, setDuration] = useState<DurationSec>(5);
  const [resolution, setResolution] = useState<Resolution>("1080p");

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageName, setImageName] = useState("");
  const [audioName, setAudioName] = useState("");
  const [notice, setNotice] = useState(false);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageName(file.name);
    const url = URL.createObjectURL(file);
    setImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
  };

  const clearImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImagePreview(null);
    setImageName("");
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const handleAudioPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAudioName(file.name);
  };

  const clearAudio = () => {
    setAudioName("");
    if (audioInputRef.current) audioInputRef.current.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(true);
    window.setTimeout(() => setNotice(false), 3200);
  };

  const stageAspectClass =
    aspect === "9:16"
      ? "aspect-[9/16] max-h-[300px] w-auto"
      : aspect === "1:1"
      ? "aspect-square max-h-[300px] w-auto"
      : "aspect-video w-full max-w-[680px]";

  const modeOptions: Array<{ id: VideoMode; label: string; icon: React.ReactNode }> = [
    { id: "text", label: isKm ? "អត្ថបទ" : "Text", icon: <Type className="h-3.5 w-3.5" /> },
    { id: "image", label: isKm ? "រូបភាព" : "Image", icon: <ImagePlus className="h-3.5 w-3.5" /> },
    { id: "lyrics", label: isKm ? "ទំនុកចម្រៀង" : "Lyrics", icon: <Music2 className="h-3.5 w-3.5" /> },
  ];

  return (
    <AppShell>
      <div className="min-h-[calc(100vh-5rem)] w-full bg-[#07060d] rounded-2xl px-3 sm:px-6 py-5 sm:py-6 flex flex-col items-center justify-center overflow-x-hidden">
        <div className="w-full max-w-4xl space-y-5">
          {/* Surface 1: Main Cinema Stage */}
          <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#120e24] via-[#0b0915] to-[#080710] px-4 py-7 sm:py-9 flex flex-col items-center justify-center min-h-[260px] sm:min-h-[320px]">
            {/* Subtle ambient violet glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-64 w-[480px] rounded-full bg-violet-600/15 blur-3xl"
            />

            {/* Top-left minimal film frame indicator */}
            <div className="absolute top-3.5 left-4 flex items-center gap-2 text-[11px] font-mono text-zinc-400">
              <Film className="h-3.5 w-3.5 text-violet-400" />
              <span>{aspect}</span>
              <span className="text-zinc-600">·</span>
              <span>{duration}s</span>
              <span className="text-zinc-600">·</span>
              <span>{resolution}</span>
            </div>

            {/* Top-right clean Coming Soon pill */}
            <div className="absolute top-3.5 right-4 inline-flex items-center gap-1.5 rounded-full border border-violet-500/25 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-200 whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
              <span>{isKm ? "កំពុងរៀបចំ · បើកប្រើឆាប់ៗ" : "Coming Soon"}</span>
            </div>

            {/* Responsive Cinema Frame Preview */}
            <div
              className={`relative mt-6 mx-auto flex items-center justify-center rounded-xl border border-white/[0.08] bg-[#07060d]/85 overflow-hidden transition-all duration-300 ${stageAspectClass}`}
            >
              {/* Minimal corner viewfinder marks */}
              <span className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 border-t border-l border-white/25 rounded-tl-xs" />
              <span className="pointer-events-none absolute top-2.5 right-2.5 h-3 w-3 border-t border-r border-white/25 rounded-tr-xs" />
              <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b border-l border-white/25 rounded-bl-xs" />
              <span className="pointer-events-none absolute bottom-2.5 right-2.5 h-3 w-3 border-b border-r border-white/25 rounded-br-xs" />

              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt={imageName || (isKm ? "រូបភាពចាប់ផ្ដើម" : "Start frame")}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2.5 px-6 text-center">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.03] text-violet-300">
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <p className="text-xs sm:text-sm font-medium text-zinc-200 max-w-md line-clamp-2">
                    {prompt.trim()
                      ? prompt
                      : isKm
                      ? "ឆាកវីដេអូរបស់អ្នកនឹងបង្ហាញនៅទីនេះ"
                      : "Your video preview will appear here"}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Surface 2: Sleek Floating Composer */}
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-white/[0.09] bg-[#0e0c18]/95 p-4 sm:p-5 space-y-3.5 shadow-2xl focus-within:border-violet-500/45 transition-colors"
          >
            {/* Top Row: Segmented Mode Switcher + optional Image trigger */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center rounded-xl bg-white/[0.04] p-1 border border-white/[0.06]">
                {modeOptions.map((item) => {
                  const active = mode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setMode(item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? "bg-white/[0.12] text-white"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {mode === "image" && (
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImagePick}
                    className="hidden"
                  />
                  {imageName ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] text-violet-200 max-w-[200px]">
                      <ImagePlus className="h-3 w-3 shrink-0" />
                      <span className="truncate">{imageName}</span>
                      <button
                        type="button"
                        onClick={clearImage}
                        aria-label={isKm ? "លុបរូបភាព" : "Remove image"}
                        className="text-zinc-300 hover:text-white shrink-0"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.07] px-3 py-1 text-[11px] font-medium text-zinc-200 transition-colors"
                    >
                      <ImagePlus className="h-3.5 w-3.5 text-violet-300" />
                      <span>{isKm ? "រើសរូបភាព" : "Add Image"}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Spacious Borderless Textarea */}
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                mode === "lyrics"
                  ? isKm
                    ? "បិទភ្ជាប់ទំនុកចម្រៀង ឬពិពណ៌នាអារម្មណ៍ឈុតវីដេអូ..."
                    : "Paste your lyrics or describe the visual mood..."
                  : isKm
                  ? "ពិពណ៌នាឈុតវីដេអូដែលអ្នកចង់បង្កើត..."
                  : "Describe the video scene you want to create..."
              }
              style={{
                background: "transparent",
                border: 0,
                outline: "none",
                boxShadow: "none",
                resize: "none",
              }}
              className="w-full text-sm text-white placeholder:text-zinc-500 leading-relaxed focus:outline-none focus:ring-0"
            />

            {/* One Compact Row of Clickable Mood Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              {MOOD_CHIPS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setPrompt(isKm ? chip.promptKm : chip.promptEn)}
                  className="rounded-full border border-white/[0.07] bg-white/[0.025] hover:border-violet-500/40 hover:bg-white/[0.06] px-3 py-1 text-[11px] text-zinc-300 hover:text-white transition-colors whitespace-nowrap"
                >
                  {isKm ? chip.km : chip.en}
                </button>
              ))}
            </div>

            {/* Single Clean Bottom Control Strip */}
            <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {/* Attach Song (optional) */}
                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleAudioPick}
                  className="hidden"
                />
                {audioName ? (
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 text-[11px] text-violet-200 max-w-[160px]">
                    <Music2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{audioName}</span>
                    <button
                      type="button"
                      onClick={clearAudio}
                      aria-label={isKm ? "ដកបទចម្រៀង" : "Remove song"}
                      className="text-zinc-300 hover:text-white shrink-0"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => audioInputRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] px-2.5 text-[11px] font-medium text-zinc-300 hover:text-white transition-colors whitespace-nowrap"
                  >
                    <Music2 className="h-3.5 w-3.5 text-violet-300" />
                    <span>{isKm ? "ភ្ជាប់បទចម្រៀង" : "Attach Song"}</span>
                  </button>
                )}

                {/* Aspect Ratio Pills */}
                <div className="inline-flex h-8 items-center rounded-lg border border-white/[0.08] bg-white/[0.02] p-0.5">
                  {ASPECT_RATIOS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setAspect(r)}
                      className={`h-full rounded-md px-2 text-[11px] font-mono transition-colors ${
                        aspect === r
                          ? "bg-white/[0.12] text-white"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                {/* Duration Pills */}
                <div className="inline-flex h-8 items-center rounded-lg border border-white/[0.08] bg-white/[0.02] p-0.5">
                  {DURATIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setDuration(sec)}
                      className={`h-full rounded-md px-2 text-[11px] font-mono transition-colors ${
                        duration === sec
                          ? "bg-white/[0.12] text-white"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>

                {/* Resolution Pills */}
                <div className="inline-flex h-8 items-center rounded-lg border border-white/[0.08] bg-white/[0.02] p-0.5">
                  {RESOLUTIONS.map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => setResolution(res)}
                      className={`h-full rounded-md px-2 text-[11px] font-mono transition-colors ${
                        resolution === res
                          ? "bg-white/[0.12] text-white"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {res}
                    </button>
                  ))}
                </div>
              </div>

              {/* Single Crisp Primary CTA Button */}
              <button
                type="submit"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 px-4 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isKm ? "បង្កើតវីដេអូ" : "Create Video"}</span>
              </button>
            </div>

            {notice && (
              <div className="text-center text-xs text-violet-200 pt-1">
                {isKm
                  ? "មុខងារបង្កើតវីដេអូ AI កំពុងរៀបចំ និងនឹងបើកប្រើឆាប់ៗនេះ។"
                  : "AI Video generation is launching soon."}
              </div>
            )}
          </form>
        </div>
      </div>
    </AppShell>
  );
}
