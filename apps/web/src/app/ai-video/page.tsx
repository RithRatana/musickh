"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Clock,
  Film,
  ImagePlus,
  Music2,
  Ratio,
  Sparkles,
  Type,
  Upload,
  Video,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell/AppShell";
import { StudioSelect } from "@/components/StudioSelect";
import { useI18n } from "@/i18n/I18nProvider";

type VideoMode = "text" | "image" | "lyric";

const VIDEO_MODELS = [
  { value: "kling-3.0", label: "Kling 3.0 — Lip-Sync & People", ratePerSec: 0.075 },
  { value: "veo-3.1", label: "Google Veo 3.1 — Cinematic + Audio", ratePerSec: 0.1 },
  { value: "runway-gen4", label: "Runway Gen-4 — Camera Control", ratePerSec: 0.05 },
  { value: "seedance-2.0", label: "Seedance 2.0 — Fast & Budget", ratePerSec: 0.06 },
];

const ASPECT_RATIOS = [
  { id: "16:9", label: "16:9", sub: "YouTube", frame: "aspect-video max-w-[340px]" },
  { id: "9:16", label: "9:16", sub: "TikTok", frame: "aspect-[9/16] max-w-[175px]" },
  { id: "1:1", label: "1:1", sub: "Square", frame: "aspect-square max-w-[240px]" },
] as const;

const DURATIONS = [5, 10, 15] as const;
const RESOLUTIONS = ["720p", "1080p"] as const;

const SCENE_CHIPS = [
  {
    km: "ភ្នំពេញពេលយប់",
    en: "Phnom Penh Night",
    prompt: "Cinematic Phnom Penh skyline at night, neon purple reflections on wet streets, slow aerial glide, moody film lighting",
  },
  {
    km: "ថ្ងៃរះនៅអង្គរ",
    en: "Angkor Sunrise",
    prompt: "Golden sunrise mist drifting slowly over Angkor Wat temple silhouettes, warm volumetric rays, sweeping drone shot",
  },
  {
    km: "ភ្លៀងធ្លាក់មាត់បង្អួច",
    en: "Rainy Window",
    prompt: "Soft raindrops streaming down a cozy bedroom window at night, blurred bokeh city lights, calm lo-fi aesthetic",
  },
  {
    km: "ឆាកប្រគំតន្ត្រី",
    en: "Concert Stage",
    prompt: "Atmospheric concert stage with glowing violet spotlights, floating dust haze, dramatic camera orbit around microphone",
  },
  {
    km: "សមុទ្រពេលល្ងាច",
    en: "Sunset Beach",
    prompt: "Calm ocean waves reflecting pastel purple and orange sunset sky, gentle slow-motion breeze, dreamy music video mood",
  },
  {
    km: "ណេអុង Cyberpunk",
    en: "Neon Cyberpunk",
    prompt: "Futuristic rain-slicked alley bathed in glowing cyan and magenta neon signs, rhythmic camera push-in, ultra-sharp 4K look",
  },
];

export default function AiVideoStudioPage() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [mode, setMode] = useState<VideoMode>("text");
  const [model, setModel] = useState("kling-3.0");
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<(typeof ASPECT_RATIOS)[number]["id"]>("16:9");
  const [duration, setDuration] = useState<(typeof DURATIONS)[number]>(5);
  const [resolution, setResolution] = useState<(typeof RESOLUTIONS)[number]>("1080p");
  const [cameraMotion, setCameraMotion] = useState("smooth-pan");

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>("");
  const [audioName, setAudioName] = useState<string>("");

  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const selectedModel = useMemo(
    () => VIDEO_MODELS.find((m) => m.value === model) || VIDEO_MODELS[0],
    [model]
  );
  const selectedRatio = useMemo(
    () => ASPECT_RATIOS.find((r) => r.id === aspect) || ASPECT_RATIOS[0],
    [aspect]
  );

  const estCost = (selectedModel.ratePerSec * duration * (resolution === "1080p" ? 1.2 : 1)).toFixed(2);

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

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] pb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-purple-500/30 bg-purple-500/15 text-purple-300">
                <Video className="h-4 w-4" />
              </span>
              <h1 className="text-xl font-bold text-[#F5F3FF]">
                {isKm ? "បង្កើតវីដេអូ AI" : "AI Video"}
              </h1>
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300">
                {isKm ? "ឆាប់ៗ" : "Soon"}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#A5A1C2]">
              {isKm
                ? "បង្កើត Music Video ឬ Lyric Video សម្រាប់បទចម្រៀងរបស់អ្នក — រៀបចំរួចរាល់សម្រាប់ភ្ជាប់ fal.ai (Kling / Veo / Runway / Seedance)។"
                : "Create cinematic Music Videos and Lyric Visuals — ready to connect via fal.ai (Kling / Veo / Runway / Seedance)."}
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#0B0F23] p-1">
            {[
              { id: "text" as const, icon: Type, km: "អត្ថបទ → វីដេអូ", en: "Text" },
              { id: "image" as const, icon: ImagePlus, km: "រូប → វីដេអូ", en: "Image" },
              { id: "lyric" as const, icon: Music2, km: "វីដេអូទំនុក", en: "Lyric" },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`inline-flex h-7.5 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[11px] font-semibold transition ${
                    active
                      ? "bg-purple-500/25 text-purple-200 border border-purple-500/40"
                      : "text-[#9B96B8] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {isKm ? tab.km : tab.en}
                </button>
              );
            })}
          </div>
        </header>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Composer */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0B0F23]/95 p-4 space-y-3.5 lg:col-span-8">
            {/* Top Row: Model + Camera */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <StudioSelect
                label={isKm ? "ម៉ូដែល Video AI" : "Video AI Model"}
                value={model}
                onChange={setModel}
                options={VIDEO_MODELS.map((m) => ({ value: m.value, label: m.label }))}
                minMenuWidth={0}
              />
              <StudioSelect
                label={isKm ? "ចលនាកាមេរ៉ា" : "Camera Motion"}
                value={cameraMotion}
                onChange={setCameraMotion}
                options={[
                  { value: "smooth-pan", label: isKm ? "រំកិលយឺតៗ (Smooth Pan)" : "Smooth Pan" },
                  { value: "slow-zoom", label: isKm ? "ពង្រីកចូលយឺត (Slow Zoom)" : "Slow Zoom In" },
                  { value: "drone-orbit", label: isKm ? "ដ្រូនបង្វិល (Drone Orbit)" : "Drone Orbit" },
                  { value: "static", label: isKm ? "នឹងថ្កល់ (Static Shot)" : "Static Shot" },
                ]}
                minMenuWidth={0}
              />
            </div>

            {/* Optional Reference Image (Image-to-Video) */}
            {mode === "image" && (
              <div className="rounded-xl border border-dashed border-white/[0.12] bg-[#070A18] p-3.5">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImagePick}
                  className="hidden"
                />
                {imagePreview ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={imagePreview}
                        alt="Reference"
                        className="h-12 w-12 rounded-lg object-cover border border-white/10 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#F5F3FF]">{imageName}</p>
                        <p className="text-[11px] text-[#8E89B0]">
                          {isKm ? "រូបភាពចាប់ផ្ដើម (Start Frame)" : "Start Frame Reference"}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearImage}
                      aria-label="Remove image"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#A5A1C2] hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 py-3 text-xs font-semibold text-[#B8B3D1] hover:text-white transition"
                  >
                    <Upload className="h-4 w-4 text-purple-300" />
                    {isKm ? "Upload រូបគម្រប ឬរូបឈុតចាប់ផ្ដើម" : "Upload cover art or start frame image"}
                  </button>
                )}
              </div>
            )}

            {/* Optional Audio Track Link */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#070A18] px-3.5 py-2.5">
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                onChange={handleAudioPick}
                className="hidden"
              />
              <div className="flex items-center gap-2 min-w-0 text-xs">
                <Music2 className="h-4 w-4 text-purple-300 shrink-0" />
                <span className="truncate text-[#D6D3EA]">
                  {audioName || (isKm ? "ភ្ជាប់បទចម្រៀង (ស្រេចចិត្ត)" : "Attach audio track (optional)")}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {audioName && (
                  <button
                    type="button"
                    onClick={() => {
                      setAudioName("");
                      if (audioInputRef.current) audioInputRef.current.value = "";
                    }}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/10 text-[#9B96B8] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 text-[11px] font-semibold text-[#D6D3EA] hover:border-white/20"
                >
                  <Upload className="h-3 w-3" />
                  {isKm ? "ជ្រើសបទ" : "Browse"}
                </button>
              </div>
            </div>

            {/* Prompt Box */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#D6D3EA]">
                {mode === "lyric"
                  ? isKm
                    ? "ទំនុកចម្រៀង & រចនាប័ទ្មឈុត"
                    : "Lyrics & Visual Style"
                  : isKm
                  ? "ពិពណ៌នាឈុតវីដេអូ (Prompt)"
                  : "Scene Prompt"}
              </label>
              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  isKm
                    ? "ឧ. ទីក្រុងភ្នំពេញពេលយប់ ភ្លៀងធ្លាក់តិចៗ ពន្លឺភ្លើងណេអុងពណ៌ស្វាយ..."
                    : "e.g. Cinematic Phnom Penh skyline at night, gentle rain, neon purple reflections..."
                }
                className="w-full rounded-xl border border-white/[0.09] bg-[#070A18] px-3.5 py-2.5 text-xs text-[#F5F3FF] placeholder:text-[#6B6789] outline-none focus:border-purple-500/40"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SCENE_CHIPS.map((chip) => (
                  <button
                    key={chip.en}
                    type="button"
                    onClick={() => setPrompt(chip.prompt)}
                    className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[10px] font-medium text-[#B8B3D1] transition hover:border-purple-500/40 hover:bg-purple-500/15 hover:text-purple-200"
                  >
                    {isKm ? chip.km : chip.en}
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio / Duration / Resolution */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B8B3D1]">
                  <Ratio className="h-3.5 w-3.5 text-purple-300" />
                  {isKm ? "សមាមាត្រ" : "Ratio"}
                </span>
                <div className="flex gap-1.5">
                  {ASPECT_RATIOS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setAspect(r.id)}
                      className={`h-8 flex-1 rounded-lg border text-[11px] font-semibold transition ${
                        aspect === r.id
                          ? "border-purple-500/50 bg-purple-500/20 text-purple-200"
                          : "border-white/[0.08] bg-white/[0.02] text-[#A5A1C2] hover:border-white/[0.16]"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B8B3D1]">
                  <Clock className="h-3.5 w-3.5 text-purple-300" />
                  {isKm ? "រយៈពេល" : "Duration"}
                </span>
                <div className="flex gap-1.5">
                  {DURATIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDuration(d)}
                      className={`h-8 flex-1 rounded-lg border text-[11px] font-semibold transition ${
                        duration === d
                          ? "border-purple-500/50 bg-purple-500/20 text-purple-200"
                          : "border-white/[0.08] bg-white/[0.02] text-[#A5A1C2] hover:border-white/[0.16]"
                      }`}
                    >
                      {d}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B8B3D1]">
                  <Film className="h-3.5 w-3.5 text-purple-300" />
                  {isKm ? "គុណភាព" : "Resolution"}
                </span>
                <div className="flex gap-1.5">
                  {RESOLUTIONS.map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => setResolution(res)}
                      className={`h-8 flex-1 rounded-lg border text-[11px] font-semibold transition ${
                        resolution === res
                          ? "border-purple-500/50 bg-purple-500/20 text-purple-200"
                          : "border-white/[0.08] bg-white/[0.02] text-[#A5A1C2] hover:border-white/[0.16]"
                      }`}
                    >
                      {res}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
              <div className="text-[11px] text-[#8E89B0]">
                {isKm ? "តម្លៃប៉ាន់ស្មាន API៖ " : "Est. API cost: "}
                <span className="font-mono font-bold text-[#F5F3FF]">${estCost}</span>
                <span className="ml-2 text-[#6B6789]">· {selectedRatio.sub}</span>
              </div>
              <button
                type="button"
                disabled
                className="inline-flex h-9 min-w-[164px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-purple-600/35 border border-purple-500/30 px-4 text-xs font-semibold text-purple-100/80 cursor-not-allowed"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {isKm ? "បង្កើតវីដេអូ (ឆាប់ៗ)" : "Generate Video (Soon)"}
              </button>
            </div>
          </div>

          {/* Right Live Preview Frame */}
          <div className="h-fit rounded-xl border border-white/[0.08] bg-[#0B0F23]/95 p-4 lg:col-span-4 lg:sticky lg:top-4">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
              <span className="text-xs font-bold text-[#F5F3FF]">
                {isKm ? "ផ្ទាំងមើលវីដេអូ" : "Live Frame Preview"}
              </span>
              <span className="rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-[#B8B3D1]">
                {aspect} · {duration}s · {resolution}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center py-4">
              <div
                className={`relative w-full overflow-hidden rounded-xl border border-white/[0.12] bg-[#070A18] flex flex-col items-center justify-center p-4 text-center ${selectedRatio.frame}`}
              >
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="h-full w-full object-cover rounded-lg opacity-80"
                  />
                ) : (
                  <>
                    <Film className="h-7 w-7 text-purple-300/80" />
                    <p className="mt-2 text-xs font-semibold text-[#D6D3EA]">
                      {isKm ? "រង់ចាំភ្ជាប់ Video AI API" : "Ready for Video AI API"}
                    </p>
                    <p className="mt-1 max-w-[210px] text-[11px] leading-relaxed text-[#7E799F]">
                      {isKm
                        ? "ដាក់ fal.ai / Kling / Veo Key ក្នុង Admin → AI Providers ដើម្បីបើកប្រើពិត។"
                        : "Add a fal.ai / Kling / Veo key in Admin → AI Providers to enable live generation."}
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-3 text-center text-[10px]">
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
                <div className="text-[#7E799F]">{isKm ? "ម៉ូដែល" : "Model"}</div>
                <div className="mt-0.5 truncate font-semibold text-[#F5F3FF]">{selectedModel.value}</div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
                <div className="text-[#7E799F]">{isKm ? "ទម្រង់" : "Mode"}</div>
                <div className="mt-0.5 truncate font-semibold capitalize text-[#F5F3FF]">{mode}</div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
                <div className="text-[#7E799F]">{isKm ? "ប៉ាន់ស្មាន" : "Est. Cost"}</div>
                <div className="mt-0.5 font-mono font-semibold text-emerald-400">${estCost}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
