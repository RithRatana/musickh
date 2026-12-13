"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Disc3,
  Download,
  Music2,
  Palette,
  RefreshCw,
  Save,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StudioSelect, type StudioSelectOption } from "@/components/StudioSelect";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const PREVIEW_CANVAS_SIZE = 1024;

type CoverSize = 1080 | 1400 | 1600 | 3000;
type ArtStyle = "cinematic" | "neon-wave" | "sunset-glow" | "vintage-vinyl" | "minimalist" | "cosmic";

interface SongItem {
  id: string;
  title: string;
  genre?: string;
}

interface CoverPreset {
  id: string;
  labelEn: string;
  labelKm: string;
  stops: [string, string, string];
  accent: string;
}

const COVER_SIZES: Array<{ size: CoverSize; tagEn: string; tagKm: string }> = [
  { size: 1080, tagEn: "Social HD", tagKm: "Social HD" },
  { size: 1400, tagEn: "Streaming", tagKm: "Streaming" },
  { size: 1600, tagEn: "High-Res", tagKm: "គុណភាពខ្ពស់" },
  { size: 3000, tagEn: "Master", tagKm: "Master" },
];

const COVER_PRESETS: CoverPreset[] = [
  {
    id: "midnight-violet",
    labelEn: "Midnight Violet",
    labelKm: "ស្វាយរាត្រី",
    stops: ["#0B0724", "#6D28D9", "#EC4899"],
    accent: "#F5D0FE",
  },
  {
    id: "angkor-gold",
    labelEn: "Angkor Gold",
    labelKm: "មាសអង្គរ",
    stops: ["#1C0F13", "#B45309", "#F59E0B"],
    accent: "#FEF3C7",
  },
  {
    id: "cyber-emerald",
    labelEn: "Emerald Night",
    labelKm: "មរកតរាត្រី",
    stops: ["#051B1F", "#0F766E", "#34D399"],
    accent: "#D1FAE5",
  },
  {
    id: "crimson-vinyl",
    labelEn: "Crimson Vinyl",
    labelKm: "ក្រហមវីនីល",
    stops: ["#140614", "#9D174D", "#FB7185"],
    accent: "#FFE4E6",
  },
  {
    id: "ocean-synth",
    labelEn: "Ocean Synth",
    labelKm: "មហាសមុទ្រ",
    stops: ["#06112B", "#1D4ED8", "#38BDF8"],
    accent: "#E0F2FE",
  },
];

function hashPrompt(str: string, seed: number): () => number {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawGenerativeCoverToCanvas(
  promptText: string,
  style: ArtStyle,
  seed: number,
  titleText: string,
  size: number
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const rand = hashPrompt(promptText || titleText || "musickh", seed);

  const palettes: Record<ArtStyle, [string, string, string, string]> = {
    cinematic: ["#080A18", "#31105F", "#C026D3", "#F5D0FE"],
    "neon-wave": ["#050816", "#0E7490", "#A855F7", "#67E8F9"],
    "sunset-glow": ["#1A0B1E", "#BE123C", "#F59E0B", "#FDE68A"],
    "vintage-vinyl": ["#171210", "#7C2D12", "#D97706", "#FEF3C7"],
    minimalist: ["#09090B", "#27272A", "#9333EA", "#E9D5FF"],
    cosmic: ["#04071A", "#1E1B4B", "#EC4899", "#C4B5FD"],
  };

  const [c0, c1, c2, accent] = palettes[style];

  // Base angled gradient
  const angle = rand() * Math.PI * 2;
  const gx = Math.cos(angle) * size * 0.5;
  const gy = Math.sin(angle) * size * 0.5;
  const bg = ctx.createLinearGradient(
    size * 0.5 - gx,
    size * 0.5 - gy,
    size * 0.5 + gx,
    size * 0.5 + gy
  );
  bg.addColorStop(0, c0);
  bg.addColorStop(0.55, c1);
  bg.addColorStop(1, c2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Layered atmospheric light orbs
  const orbCount = style === "minimalist" ? 2 : 5;
  for (let i = 0; i < orbCount; i++) {
    const ox = size * (0.12 + rand() * 0.76);
    const oy = size * (0.12 + rand() * 0.68);
    const or = size * (0.18 + rand() * 0.36);
    const orb = ctx.createRadialGradient(ox, oy, 0, ox, oy, or);
    orb.addColorStop(0, i % 2 === 0 ? `${accent}55` : `${c2}66`);
    orb.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, size, size);
  }

  // Style-specific artistic motifs
  if (style === "neon-wave" || style === "cosmic") {
    ctx.lineWidth = Math.max(1.5, size / 420);
    for (let w = 0; w < 9; w++) {
      ctx.beginPath();
      const baseY = size * (0.28 + w * 0.055);
      const amp = size * (0.025 + rand() * 0.055);
      const freq = 0.004 + rand() * 0.005;
      const phase = rand() * Math.PI * 2;
      for (let x = 0; x <= size; x += Math.max(4, Math.floor(size / 140))) {
        const y = baseY + Math.sin(x * freq + phase) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = w % 2 === 0 ? `${accent}44` : "rgba(255,255,255,0.16)";
      ctx.stroke();
    }
  } else if (style === "sunset-glow") {
    const sunR = size * (0.18 + rand() * 0.07);
    const sunX = size * (0.4 + rand() * 0.2);
    const sunY = size * 0.42;
    const sunGrad = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
    sunGrad.addColorStop(0, "#FEF08A");
    sunGrad.addColorStop(0.6, "#FB7185");
    sunGrad.addColorStop(1, "#9333EA");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Horizon silhouette
    ctx.fillStyle = "rgba(8, 10, 24, 0.72)";
    ctx.beginPath();
    ctx.moveTo(0, size * 0.62);
    for (let x = 0; x <= size; x += size / 8) {
      ctx.lineTo(x, size * (0.56 + rand() * 0.09));
    }
    ctx.lineTo(size, size);
    ctx.lineTo(0, size);
    ctx.closePath();
    ctx.fill();
  } else if (style === "vintage-vinyl") {
    const cx = size * 0.5;
    const cy = size * 0.44;
    ctx.strokeStyle = "rgba(255, 245, 225, 0.12)";
    ctx.lineWidth = Math.max(1.5, size / 480);
    for (let r = size * 0.11; r < size * 0.42; r += size * 0.022) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c0;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.022, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === "minimalist") {
    ctx.strokeStyle = `${accent}66`;
    ctx.lineWidth = Math.max(2, size / 240);
    ctx.strokeRect(size * 0.09, size * 0.09, size * 0.82, size * 0.82);
    ctx.fillStyle = `${accent}22`;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.45, size * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Cinematic geometric glass shards
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(size * rand(), size * (0.1 + rand() * 0.65));
      ctx.rotate(rand() * Math.PI);
      const w = size * (0.15 + rand() * 0.25);
      const h = size * (0.04 + rand() * 0.1);
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.08)" : `${accent}1A`;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }

  // Subtle star/dust particles
  const particleCount = style === "minimalist" ? 18 : 65;
  for (let i = 0; i < particleCount; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.12 + rand() * 0.45})`;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size * 0.78, Math.max(1, (size / 512) * (0.6 + rand() * 1.8)), 0, Math.PI * 2);
    ctx.fill();
  }

  // Bottom readability vignette + Title
  const vignette = ctx.createLinearGradient(0, size * 0.62, 0, size);
  vignette.addColorStop(0, "rgba(7, 10, 24, 0)");
  vignette.addColorStop(1, "rgba(7, 10, 24, 0.90)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, size * 0.62, size, size * 0.38);

  if (titleText.trim()) {
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.round(size * 0.024)}px Manrope, sans-serif`;
    ctx.fillText("MUSICKH AI STUDIO", size * 0.075, size * 0.825);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 ${Math.round(size * 0.056)}px Manrope, sans-serif`;
    ctx.fillText(titleText.trim().slice(0, 28), size * 0.075, size * 0.905);
  }

  return canvas;
}

function drawPresetToCanvas(presetKey: string, titleText: string, size: number): HTMLCanvasElement {
  const preset = COVER_PRESETS.find((p) => p.id === presetKey) || COVER_PRESETS[0];
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, preset.stops[0]);
  grad.addColorStop(0.55, preset.stops[1]);
  grad.addColorStop(1, preset.stops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(
    size * 0.72,
    size * 0.28,
    size * 0.04,
    size * 0.72,
    size * 0.28,
    size * 0.52
  );
  glow.addColorStop(0, "rgba(255, 255, 255, 0.26)");
  glow.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
  ctx.lineWidth = Math.max(1, size / 512);
  for (let r = size * 0.14; r < size * 0.44; r += size * 0.035) {
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.44, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(8, 11, 26, 0.72)";
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.44, size * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = preset.accent;
  ctx.lineWidth = Math.max(2, size / 256);
  ctx.stroke();

  const vignette = ctx.createLinearGradient(0, size * 0.62, 0, size);
  vignette.addColorStop(0, "rgba(7, 10, 24, 0)");
  vignette.addColorStop(1, "rgba(7, 10, 24, 0.88)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, size * 0.62, size, size * 0.38);

  ctx.fillStyle = preset.accent;
  ctx.font = `700 ${Math.round(size * 0.026)}px Manrope, sans-serif`;
  ctx.fillText("MUSICKH AI STUDIO", size * 0.075, size * 0.82);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 ${Math.round(size * 0.056)}px Manrope, sans-serif`;
  const safeTitle = (titleText || "Untitled Track").slice(0, 28);
  ctx.fillText(safeTitle, size * 0.075, size * 0.905);

  return canvas;
}

function drawImageFileToCanvas(file: File, size: number): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image"));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Failed to load image"));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        }
        resolve(canvas);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas export failed"));
      },
      mime,
      quality
    );
  });
}

export default function CoverArtStudioPage() {
  const { locale, t } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";

  const [songs, setSongs] = useState<SongItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedSongId, setSelectedSongId] = useState("");
  const [titleEdit, setTitleEdit] = useState("");
  const [targetSize, setTargetSize] = useState<CoverSize>(1400);
  const [presetId, setPresetId] = useState<string>("midnight-violet");
  const [sourceFile, setSourceFile] = useState<File | null>(null);

  const [coverMode, setCoverMode] = useState<"preset" | "generative" | "upload">("preset");
  const [aiPrompt, setAiPrompt] = useState("");
  const [artStyle, setArtStyle] = useState<ArtStyle>("cinematic");
  const [artSeed, setArtSeed] = useState<number>(2026);

  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [saving, setSaving] = useState(false);

  const artStyleOptions: StudioSelectOption[] = [
    { value: "cinematic", label: isKm ? "ភាពយន្ត (Cinematic)" : "Cinematic" },
    { value: "neon-wave", label: isKm ? "រលកនីអុង (Neon Wave)" : "Neon Wave" },
    { value: "sunset-glow", label: isKm ? "ថ្ងៃលិច (Sunset Glow)" : "Sunset Glow" },
    { value: "vintage-vinyl", label: isKm ? "វីនីលបុរាណ (Vinyl)" : "Vintage Vinyl" },
    { value: "minimalist", label: isKm ? "សាមញ្ញទំនើប (Minimal)" : "Minimalist" },
    { value: "cosmic", label: isKm ? "អវកាស (Cosmic)" : "Cosmic Wave" },
  ];

  const loadSongs = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await apiFetch<{ items: SongItem[] }>("/library/songs");
      setSongs(res.items || []);
      if (res.items?.length) {
        setSelectedSongId((prev) => prev || res.items[0].id);
        setTitleEdit((prev) => prev || res.items[0].title);
      }
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Failed to load songs from library.");
    }
  }, []);

  useEffect(() => {
    loadSongs();
  }, [loadSongs]);

  useEffect(() => {
    let active = true;
    const renderPreview = async () => {
      try {
        let canvas: HTMLCanvasElement;
        if (coverMode === "upload" && sourceFile) {
          canvas = await drawImageFileToCanvas(sourceFile, PREVIEW_CANVAS_SIZE);
        } else if (coverMode === "generative") {
          canvas = drawGenerativeCoverToCanvas(
            aiPrompt,
            artStyle,
            artSeed,
            titleEdit,
            PREVIEW_CANVAS_SIZE
          );
        } else {
          canvas = drawPresetToCanvas(presetId, titleEdit, PREVIEW_CANVAS_SIZE);
        }
        if (active) setPreviewDataUrl(canvas.toDataURL("image/png"));
      } catch {
        // ignore preview errors
      }
    };
    void renderPreview();
    return () => {
      active = false;
    };
  }, [coverMode, sourceFile, presetId, titleEdit, aiPrompt, artStyle, artSeed]);

  const handleGenerateCover = () => {
    const nextSeed = Math.floor(Math.random() * 999_999);
    setArtSeed(nextSeed);
    setCoverMode("generative");
    pushToast(
      isKm ? "បានបង្កើតគម្របបទថ្មីឥតគិតថ្លៃរួចរាល់" : "Generated new cover artwork!",
      "success"
    );
  };

  const handleImagePick = (file: File) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      pushToast(isKm ? "គាំទ្រតែ PNG, JPG ឬ WEBP ប៉ុណ្ណោះ" : "Only PNG, JPEG, or WEBP images are supported.", "error");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      pushToast(isKm ? "ទំហំរូបភាពលើសកំណត់ 10 MB" : "Image exceeds 10 MB size limit.", "error");
      return;
    }
    setSourceFile(file);
    setCoverMode("upload");
  };

  const renderFullResolutionCanvas = async (): Promise<HTMLCanvasElement> => {
    if (coverMode === "upload" && sourceFile) {
      return drawImageFileToCanvas(sourceFile, targetSize);
    }
    if (coverMode === "generative") {
      return drawGenerativeCoverToCanvas(aiPrompt, artStyle, artSeed, titleEdit, targetSize);
    }
    return drawPresetToCanvas(presetId, titleEdit, targetSize);
  };

  const handleExportPng = async () => {
    setExporting(true);
    try {
      const canvas = await renderFullResolutionCanvas();
      const blob = await canvasToBlob(canvas, "image/png");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cover_${targetSize}x${targetSize}.png`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast(
        isKm ? `បានទាញយកគម្រប ${targetSize}×${targetSize} PNG` : `Exported ${targetSize}×${targetSize} PNG`,
        "success"
      );
    } catch {
      pushToast(isKm ? "មិនអាចទាញយករូបភាពបានទេ" : "Export failed", "error");
    } finally {
      setExporting(false);
    }
  };

  const handleSaveToSong = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSongId) {
      pushToast(isKm ? "សូមជ្រើសរើសបទចម្រៀង" : "Please select a song from your library.", "error");
      return;
    }
    setSaving(true);
    try {
      const canvas = await renderFullResolutionCanvas();
      let blob = await canvasToBlob(canvas, "image/png");
      let mime = "image/png";
      let ext = "png";
      if (blob.size > 9.5 * 1024 * 1024) {
        blob = await canvasToBlob(canvas, "image/jpeg", 0.94);
        mime = "image/jpeg";
        ext = "jpg";
      }
      const fd = new FormData();
      fd.append("file", new File([blob], `cover_${targetSize}.${ext}`, { type: mime }));
      fd.append("kind", "image");
      const up = await apiFetch<{ id: string }>("/library/upload", { method: "POST", body: fd });
      await apiFetch(`/library/songs/${selectedSongId}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: titleEdit.trim() || undefined,
          cover_file_id: up.id,
        }),
      });
      pushToast(
        isKm
          ? `បានរក្សាទុកគម្រប ${targetSize}×${targetSize} រួចរាល់`
          : `Saved ${targetSize}×${targetSize} cover art to song!`,
        "success"
      );
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const songOptions: StudioSelectOption[] = songs.map((s) => ({
    value: s.id,
    label: s.title,
    description: s.genre || "MusicKH AI",
  }));

  return (
    <AppShell>
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 lg:h-full lg:overflow-hidden">
        {/* Left: Full-Height Cover Controls Pane */}
        <form
          onSubmit={handleSaveToSong}
          className="w-full lg:w-[56%] flex flex-col min-h-0 rounded-xl border border-white/[0.08] bg-[#0D1124]/85 overflow-hidden"
        >
          {/* Fixed Header */}
          <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between gap-2">
            <h1 className="text-sm font-bold text-[#F5F3FF] flex items-center gap-2">
              <Disc3 className="h-4 w-4 text-[#EC4899]" />
              <span>{isKm ? "ស្ទូឌីយោគម្របបទ" : "Cover Art Studio"}</span>
            </h1>
            <span className="rounded-md border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-[#D8B4FE] tabular-nums">
              {targetSize} × {targetSize} px
            </span>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll divide-y divide-white/[0.06]">
            {loadError && (
              <div className="p-3.5 text-xs text-[#FDA4AF] bg-[#F43F5E]/10 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{loadError}</span>
                </span>
                <button type="button" onClick={loadSongs} className="inline-flex items-center gap-1 font-semibold underline shrink-0">
                  <RefreshCw className="h-3 w-3" /> {isKm ? "ម្ដងទៀត" : "Retry"}
                </button>
              </div>
            )}

            {/* Track & Title */}
            <div className="p-4 grid sm:grid-cols-2 gap-3">
              <StudioSelect
                label={isKm ? "បទចម្រៀង" : "Target Song"}
                value={selectedSongId}
                onChange={(id) => {
                  setSelectedSongId(id);
                  const found = songs.find((s) => s.id === id);
                  if (found) setTitleEdit(found.title);
                }}
                options={songOptions}
                placeholder={t("common.noSongs")}
                icon={<Music2 className="h-3.5 w-3.5" />}
              />

              <div>
                <label className="block text-xs font-semibold text-[#B8B3D1] mb-1.5">
                  {isKm ? "ចំណងជើងលើគម្រប" : "Cover Title"}
                </label>
                <input
                  type="text"
                  value={titleEdit}
                  onChange={(e) => setTitleEdit(e.target.value)}
                  placeholder={isKm ? "បញ្ចូលចំណងជើងបទ..." : "Enter track title..."}
                  className="w-full h-[42px] rounded-xl border border-[#252D5C] bg-[#080B1A] px-3 text-sm text-[#F5F3FF] focus:border-[#A855F7] focus:outline-none"
                />
              </div>
            </div>

            {/* Free Generative Cover Art */}
            <div className="p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F5F3FF] flex items-center gap-1.5">
                  <Wand2 className="h-3.5 w-3.5 text-[#A855F7]" />
                  <span>{isKm ? "បង្កើតគម្របដោយ AI ស្ទូឌីយោ (ឥតគិតថ្លៃ)" : "Instant Cover Art Generator (Free)"}</span>
                </span>
                <span className="rounded-md bg-[#10B981]/12 border border-[#10B981]/25 px-2 py-0.5 text-[10px] font-semibold text-[#6EE7B7]">
                  {isKm ? "ឥតគិតថ្លៃ" : "Free"}
                </span>
              </div>

              <div className="grid sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-7">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleGenerateCover();
                      }
                    }}
                    placeholder={
                      isKm
                        ? "វាយគំនិតគម្របបទ (ឧ. រាត្រីភ្នំពេញ, ថ្ងៃលិចមាត់ទន្លេ)..."
                        : "Enter cover mood or concept (e.g. Phnom Penh neon night)..."
                    }
                    className="w-full h-9 rounded-lg border border-white/[0.1] bg-[#080B1A] px-3 text-xs text-[#F5F3FF] placeholder:text-[#6E6891] focus:border-[#A855F7] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-5">
                  <StudioSelect
                    value={artStyle}
                    ariaLabel="Art Style"
                    onChange={(val) => {
                      setArtStyle(val as ArtStyle);
                      setCoverMode("generative");
                    }}
                    options={artStyleOptions}
                    triggerClassName="h-9 rounded-lg text-xs"
                    icon={<Palette className="h-3.5 w-3.5" />}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleGenerateCover}
                  className="flex-1 h-8.5 rounded-lg bg-[#9333EA] hover:bg-[#7E22CE] text-xs font-semibold text-white transition inline-flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{isKm ? "បង្កើតគម្របថ្មីភ្លាមៗ" : "Generate Cover Art"}</span>
                </button>
                {coverMode === "generative" && (
                  <button
                    type="button"
                    onClick={handleGenerateCover}
                    className="h-8.5 rounded-lg border border-white/[0.1] bg-white/[0.04] hover:border-[#A855F7]/50 px-3 text-xs font-medium text-[#E2DCF7] inline-flex items-center gap-1.5 transition"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{isKm ? "ប្ដូររូបថ្មី" : "Variation"}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Output Square Size Selector */}
            <div className="p-4 space-y-2">
              <div className="text-xs font-semibold text-[#B8B3D1]">
                {isKm ? "ទំហំការ៉េ (Square Size)" : "Output Square Size"}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {COVER_SIZES.map(({ size, tagEn, tagKm }) => {
                  const active = targetSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setTargetSize(size)}
                      className={`rounded-lg border px-3 py-2 text-left transition ${
                        active
                          ? "border-[#EC4899]/70 bg-[#9333EA]/20 text-white"
                          : "border-white/[0.08] bg-[#080B1A]/75 text-[#9D97BC] hover:border-white/[0.18] hover:text-white"
                      }`}
                    >
                      <div className="text-xs font-bold tabular-nums">{size} × {size}</div>
                      <div className="text-[10px] text-[#B8B3D1]/75 mt-0.5">{isKm ? tagKm : tagEn}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visual Color Swatch Theme Selector */}
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#B8B3D1]">
                  {isKm ? "ពណ៌គម្របស្វ័យប្រវត្តិ" : "Studio Cover Theme"}
                </span>
                {coverMode !== "preset" && (
                  <button
                    type="button"
                    onClick={() => setCoverMode("preset")}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#D8B4FE] hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{isKm ? "ប្រើពណ៌ Studio វិញ" : "Switch back to theme"}</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {COVER_PRESETS.map((preset) => {
                  const active = coverMode === "preset" && presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setCoverMode("preset");
                        setPresetId(preset.id);
                      }}
                      className={`group rounded-lg border p-1.5 text-left transition ${
                        active
                          ? "border-[#EC4899]/80 bg-white/[0.06]"
                          : "border-white/[0.08] bg-[#080B1A]/60 hover:border-white/[0.18]"
                      }`}
                    >
                      <div
                        className="h-8 w-full rounded-md relative flex items-center justify-center"
                        style={{
                          background: `linear-gradient(135deg, ${preset.stops[0]}, ${preset.stops[1]}, ${preset.stops[2]})`,
                        }}
                      >
                        {active && (
                          <span className="h-5 w-5 rounded-full bg-black/50 text-white flex items-center justify-center">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-[11px] font-medium text-[#E2DCF7] truncate px-0.5">
                        {isKm ? preset.labelKm : preset.labelEn}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Upload */}
            <div className="p-4">
              <label className="flex items-center gap-3 rounded-lg border border-dashed border-white/[0.14] bg-[#080B1A]/70 px-3.5 py-3 cursor-pointer hover:border-[#A855F7]/60 hover:bg-[#111630] transition">
                <div className="h-8 w-8 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#D8B4FE] flex items-center justify-center shrink-0">
                  <Upload className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#F5F3FF] truncate">
                    {coverMode === "upload" && sourceFile
                      ? sourceFile.name
                      : isKm
                        ? "បញ្ចូលរូបភាពណាក៏បាន (PNG, JPG, WEBP)"
                        : "Upload any custom image (PNG, JPG, WEBP)"}
                  </div>
                  <div className="text-[11px] text-[#8E88AD]">
                    {isKm ? "កាត់ការ៉េស្វ័យប្រវត្តិតាមទំហំដែលបានជ្រើស" : "Auto center-cropped to selected square size"}
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImagePick(f);
                  }}
                />
              </label>
            </div>
          </div>

          {/* Fixed Bottom CTA */}
          <div className="shrink-0 p-4 border-t border-white/[0.06] bg-[#0A0E1F]/90">
            <button
              type="submit"
              disabled={saving || !selectedSongId}
              className="w-full h-9.5 rounded-lg btn-primary text-xs font-semibold disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Save className="h-3.5 w-3.5" />
              <span>
                {saving
                  ? isKm
                    ? "កំពុងរក្សាទុក..."
                    : "Saving..."
                  : isKm
                    ? `រក្សាទុកគម្រប (${targetSize}×${targetSize})`
                    : `Save Cover to Song (${targetSize}×${targetSize})`}
              </span>
            </button>
          </div>
        </form>

        {/* Right: Full-Height Centered Live Preview Pane */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col rounded-xl border border-white/[0.08] bg-[#0D1124]/85 overflow-hidden">
          <div className="shrink-0 px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
            <h2 className="font-semibold text-xs text-[#F5F3FF] flex items-center gap-2">
              <Disc3 className="h-3.5 w-3.5 text-[#EC4899]" />
              <span>{isKm ? "មើលគម្របបទ" : "Live Preview"}</span>
            </h2>
            <button
              type="button"
              disabled={exporting || !previewDataUrl}
              onClick={() => void handleExportPng()}
              className="inline-flex h-7.5 items-center gap-1.5 rounded-lg border border-[#A855F7]/30 bg-[#9333EA]/12 px-3 text-xs font-semibold text-[#E9D5FF] hover:bg-[#9333EA]/22 disabled:opacity-50 transition"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                {exporting
                  ? isKm
                    ? "កំពុងនាំចេញ..."
                    : "Exporting..."
                  : isKm
                    ? `ទាញយក ${targetSize}px`
                    : `Export ${targetSize}px`}
              </span>
            </button>
          </div>

          <div className="flex-1 min-h-0 p-5 flex items-center justify-center overflow-hidden">
            {previewDataUrl ? (
              <div className="relative max-h-full max-w-full aspect-square">
                <img
                  src={previewDataUrl}
                  alt="Cover preview"
                  className="h-full w-full max-h-[calc(100vh-12rem)] aspect-square rounded-xl object-cover border border-white/[0.1] shadow-xl"
                />
                <div className="absolute bottom-2.5 right-2.5 rounded-md bg-black/75 backdrop-blur-sm border border-white/15 px-2 py-0.5 text-[11px] font-semibold text-[#E9D5FF] tabular-nums">
                  {targetSize} × {targetSize} px
                </div>
              </div>
            ) : (
              <div className="w-full max-w-sm aspect-square rounded-xl border border-dashed border-white/[0.1] bg-[#080B1A] flex items-center justify-center text-xs text-[#8E88AD]">
                {targetSize} × {targetSize} px
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
