"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, Clock, Download, Image as ImageIcon, RefreshCw, Save, Upload } from "lucide-react";
import { StudioToolShell } from "@/components/StudioToolShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

interface SongItem {
  id: string;
  title: string;
  genre?: string;
}

export default function CoverArtStudioPage() {
  const { locale, t } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";

  const [songs, setSongs] = useState<SongItem[]>([]);
  const [loadingSongs, setLoadingSongs] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedSongId, setSelectedSongId] = useState("");
  const [titleEdit, setTitleEdit] = useState("");
  const [targetSize, setTargetSize] = useState<512 | 1024 | 1400>(1024);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [resizedBlob, setResizedBlob] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);

  const loadSongs = useCallback(async () => {
    setLoadingSongs(true);
    setLoadError(null);
    try {
      const res = await apiFetch<{ items: SongItem[] }>("/library/songs");
      setSongs(res.items);
      if (res.items.length) {
        setSelectedSongId((prev) => prev || res.items[0].id);
        setTitleEdit((prev) => prev || res.items[0].title);
      }
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Failed to load songs from library.");
    } finally {
      setLoadingSongs(false);
    }
  }, []);

  useEffect(() => {
    loadSongs();
  }, [loadSongs]);

  const renderResizedCanvas = useCallback((file: File, size: number) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        setPreviewDataUrl(canvas.toDataURL("image/png"));
        canvas.toBlob((blob) => {
          if (blob) setResizedBlob(blob);
        }, "image/png");
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleImagePick = (file: File, size: number) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      pushToast(isKm ? "គាំទ្រតែ PNG, JPG ឬ WEBP ប៉ុណ្ណោះ" : "Only PNG, JPEG, or WEBP images are supported.", "error");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      pushToast(isKm ? "ទំហំរូបភាពលើសកំណត់ 10 MB" : "Image exceeds 10 MB size limit.", "error");
      return;
    }
    setSourceFile(file);
    renderResizedCanvas(file, size);
  };

  useEffect(() => {
    if (sourceFile) {
      renderResizedCanvas(sourceFile, targetSize);
    }
  }, [sourceFile, targetSize, renderResizedCanvas]);

  const handleSaveToSong = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSongId) {
      pushToast(isKm ? "សូមជ្រើសរើសបទចម្រៀង" : "Please select a song from your library.", "error");
      return;
    }
    setSaving(true);
    try {
      let coverFileId: string | undefined;
      if (resizedBlob) {
        const fd = new FormData();
        fd.append("file", new File([resizedBlob], `cover_${targetSize}.png`, { type: "image/png" }));
        fd.append("kind", "image");
        const up = await apiFetch<{ id: string }>("/library/upload", { method: "POST", body: fd });
        coverFileId = up.id;
      }
      await apiFetch(`/library/songs/${selectedSongId}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: titleEdit.trim() || undefined,
          cover_file_id: coverFileId,
        }),
      });
      pushToast(isKm ? "បានរក្សាទុកគម្របបទ និងព័ត៌មានបទចម្រៀង" : "Cover art and metadata saved to song!", "success");
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <StudioToolShell
      title={isKm ? "ស្ទូឌីយោគម្របបទ (Cover Art Studio)" : "Cover Art Studio"}
      description={
        isKm
          ? "បញ្ចូលរូបគម្រប កាត់ទំហំការ៉េស្វ័យប្រវត្តិ (512px / 1024px / 1400px) និងកែសម្រួលចំណងជើងបទចម្រៀងក្នុង Library។"
          : "Upload artwork, square-crop & resize (512px / 1024px / 1400px), and attach covers + metadata to tracks in your library."
      }
      icon={<ImageIcon className="h-5 w-5" />}
      badgeText="Upload & Resize Live"
    >
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSaveToSong} className="lg:col-span-7 studio-panel rounded-xl p-6 space-y-5">
          {loadError && (
            <div className="rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-3.5 py-2.5 text-xs text-[#FF2BD6] flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{loadError}</span>
              </span>
              <button type="button" onClick={loadSongs} className="inline-flex items-center gap-1 font-semibold underline shrink-0">
                <RefreshCw className="h-3 w-3" /> {isKm ? "ម្ដងទៀត" : "Retry"}
              </button>
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-[var(--text-muted)] mb-1">
                {isKm ? "ជ្រើសរើសបទចម្រៀង" : "Target Song"} {loadingSongs ? "..." : ""}
              </label>
              <select
                value={selectedSongId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedSongId(id);
                  const found = songs.find((s) => s.id === id);
                  if (found) setTitleEdit(found.title);
                }}
                className="w-full h-9 rounded-lg studio-input px-3"
              >
                {songs.length === 0 && <option value="">{t("common.noSongs")}</option>}
                {songs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[var(--text-muted)] mb-1">
                {isKm ? "ទំហំការ៉េ (Square Resize)" : "Output Square Size"}
              </label>
              <select
                value={targetSize}
                onChange={(e) => setTargetSize(Number(e.target.value) as 512 | 1024 | 1400)}
                className="w-full h-9 rounded-lg studio-input px-3"
              >
                <option value={512}>512 × 512 px</option>
                <option value={1024}>1024 × 1024 px (Standard)</option>
                <option value={1400}>1400 × 1400 px (Streaming)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">
              {isKm ? "ចំណងជើងបទ (Metadata Title)" : "Track Metadata Title"}
            </label>
            <input
              type="text"
              value={titleEdit}
              onChange={(e) => setTitleEdit(e.target.value)}
              className="w-full h-9 rounded-lg studio-input px-3 text-xs"
            />
          </div>

          <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 cursor-pointer hover:border-[#B026FF]/50 transition text-center">
            <Upload className="h-5 w-5 text-[#B026FF]" />
            <span className="text-xs font-semibold">
              {isKm ? "ជ្រើសរើសរូបភាព (PNG, JPG, WEBP)" : "Upload cover image (PNG, JPG, WEBP)"}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImagePick(f, targetSize);
              }}
            />
          </label>

          <button
            type="submit"
            disabled={saving || !selectedSongId}
            className="w-full h-11 rounded-lg btn-logo text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុកគម្រប និង Metadata" : "Save Cover & Metadata"}</span>
          </button>
        </form>

        <div className="lg:col-span-5 space-y-4">
          <div className="studio-panel rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm">{isKm ? "រូបភាពគម្រប" : "Resized Artwork Preview"}</h2>
              {previewDataUrl && (
                <a
                  href={previewDataUrl}
                  download={`cover_${targetSize}x${targetSize}.png`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold hover:border-[#B026FF]/40"
                >
                  <Download className="h-3.5 w-3.5 text-[#B026FF]" />
                  <span>{isKm ? "ទាញយក PNG" : "Export PNG"}</span>
                </a>
              )}
            </div>
            {previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt="Cover preview"
                className="w-full aspect-square rounded-xl object-cover border border-[var(--border-subtle)]"
              />
            ) : (
              <div className="w-full aspect-square rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center text-xs text-[var(--text-muted)]">
                {targetSize} × {targetSize} px
              </div>
            )}
          </div>

          <div className="studio-panel rounded-xl p-5 border-dashed space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs">{isKm ? "បង្កើតគម្របដោយ AI" : "AI Cover Art Generation"}</span>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#B026FF]/10 border border-[#B026FF]/25 px-2 py-0.5 text-[10px] font-bold text-[#B026FF]">
                <Clock className="h-3 w-3" />
                Image Model Planned
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              {isKm
                ? "ការបង្កើតរូបគម្របដោយ AI តម្រូវឱ្យភ្ជាប់ Image Generation Model។ បច្ចុប្បន្នអ្នកអាច Upload, Crop/Resize និងកែ Metadata បានពេញលេញ។"
                : "Text-to-cover image generation requires an image model backend integration. Artwork upload, square resizing, and song metadata editing are live."}
            </p>
          </div>
        </div>
      </div>
    </StudioToolShell>
  );
}
