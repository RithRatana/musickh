"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  AudioWaveform,
  FileText,
  FolderPlus,
  Image as ImageIcon,
  Mic2,
  Music2,
  Sparkles,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StudioPageHeader } from "@/components/studio/StudioStateViews";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";

const PROJECT_TYPES = [
  { id: "music", labelEn: "AI Music Track", labelKm: "បទចម្រៀង AI", toolHref: "/create", icon: Sparkles },
  { id: "instrumental", labelEn: "Instrumental Backing", labelKm: "ភ្លេងសុទ្ធ", toolHref: "/create?mode=instrumental", icon: Music2 },
  { id: "lyrics", labelEn: "Lyrics & Songwriting", labelKm: "ទំនុកច្រៀង", toolHref: "/dashboard/lyrics-studio", icon: FileText },
  { id: "voice", labelEn: "Voice Conversion (RVC)", labelKm: "បម្លែងសំឡេង RVC", toolHref: "/dashboard/voice-conversion", icon: Mic2 },
  { id: "audio", labelEn: "Audio Workshop", labelKm: "កែច្នៃអូឌីយ៉ូ", toolHref: "/separation", icon: AudioWaveform },
] as const;

export default function CreateNewProjectPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [name, setName] = useState("");
  const [projectType, setProjectType] = useState<string>("music");
  const [description, setDescription] = useState("");
  const [coverFileId, setCoverFileId] = useState<string | null>(null);
  const [coverName, setCoverName] = useState<string>("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError(isKm ? "សូមជ្រើសរើសឯកសាររូបភាព (PNG, JPG, WebP)។" : "Please select a valid image file (PNG, JPG, WebP).");
      return;
    }
    setUploadingCover(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const uploaded = await apiFetch<{ id: string; filename?: string }>("/library/upload", {
        method: "POST",
        body: formData,
      });
      setCoverFileId(uploaded.id);
      setCoverName(file.name);
      pushToast(isKm ? "បានផ្ទុករូបភាពគម្របជោគជ័យ" : "Cover artwork uploaded", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingCover(false);
    }
  };

  const handleCreate = async (openToolAfter: boolean) => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(isKm ? "សូមបញ្ចូលឈ្មោះគម្រោង។" : "Please enter a project name.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const selected = PROJECT_TYPES.find((t) => t.id === projectType) || PROJECT_TYPES[0];
      const fullDescription = [
        `[${selected.labelEn}]`,
        description.trim(),
      ]
        .filter(Boolean)
        .join(" ");

      const created = await apiFetch<{ id: string; title: string }>("/projects", {
        method: "POST",
        body: JSON.stringify({
          title: trimmed,
          description: fullDescription || undefined,
          cover_file_id: coverFileId || undefined,
        }),
      });
      pushToast(
        isKm ? `បានបង្កើតគម្រោង "${created.title}"` : `Created project "${created.title}"`,
        "success"
      );
      if (openToolAfter) {
        router.push(selected.toolHref);
      } else {
        router.push(`/projects/${created.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <StudioPageHeader
          eyebrow={isKm ? "ការបង្កើតគម្រោងថ្មី" : "NEW PRODUCTION PROJECT"}
          title={isKm ? "បង្កើតគម្រោងតន្ត្រីថ្មី" : "Create New Project"}
          description={
            isKm
              ? "បង្កើតគម្រោងពិតដែលរក្សាទុកក្នុងគណនីរបស់អ្នក បន្ទាប់មកបើកឧបករណ៍ផលិតតន្ត្រីដែលអ្នកចង់ប្រើ។"
              : "Create a persistent music project owned by your account, then launch your chosen production tool."
          }
          actions={
            <Link
              href="/projects"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#252D5C] bg-[#121733] px-3.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#192044] transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{isKm ? "គម្រោងរបស់ខ្ញុំ" : "My Projects"}</span>
            </Link>
          }
        />

        {error && (
          <div role="alert" className="rounded-xl border border-[#FF2BD6]/35 bg-[#FF2BD6]/15 px-4 py-3 text-xs text-[#FF8CE8]">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-[#252D5C] bg-[#121733] p-6 space-y-6">
          <div className="space-y-2">
            <label htmlFor="project-name" className="block text-xs font-semibold text-[#FAFAFA]">
              {isKm ? "ឈ្មោះគម្រោង *" : "Project Name *"}
            </label>
            <input
              id="project-name"
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isKm ? "ឧ. បទចម្រៀងរដូវភ្លៀង 2026" : "e.g., Phnom Penh Midnight EP"}
              className="w-full h-10 rounded-xl border border-[#252D5C] bg-[#0B0F21] px-3.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#B026FF] focus:outline-none"
            />
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-semibold text-[#FAFAFA]">
              {isKm ? "ប្រភេទគម្រោង និងឧបករណ៍ចាប់ផ្ដើម" : "Project Type & Production Workflow"}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {PROJECT_TYPES.map((item) => {
                const Icon = item.icon;
                const active = projectType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setProjectType(item.id)}
                    className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left transition ${
                      active
                        ? "border-[#B026FF] bg-[#B026FF]/15 text-[#FAFAFA]"
                        : "border-[#252D5C] bg-[#0B0F21] text-[#A1A1AA] hover:border-[#252D5C] hover:text-[#FAFAFA]"
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#D896FF]" : "text-[#71717A]"}`} />
                    <span className="text-xs font-semibold truncate">{isKm ? item.labelKm : item.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="project-desc" className="block text-xs font-semibold text-[#FAFAFA]">
              {isKm ? "ការពិពណ៌នាគម្រោង" : "Project Description"}
            </label>
            <textarea
              id="project-desc"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isKm
                  ? "កត់ត្រាស្ទីលភ្លេង អារម្មណ៍ BPM ឬកំណត់ចំណាំផលិតកម្ម..."
                  : "Notes on style, mood, tempo, vocal direction, or arrangement..."
              }
              className="w-full rounded-xl border border-[#252D5C] bg-[#0B0F21] p-3.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#B026FF] focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#FAFAFA]">
              {isKm ? "រូបភាពគម្រប (ស្រេចចិត្ត)" : "Artwork (Optional)"}
            </span>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[#252D5C] bg-[#0B0F21] px-4 py-3 cursor-pointer hover:border-[#B026FF]/60 transition">
              <span className="flex items-center gap-2.5 min-w-0">
                <ImageIcon className="h-4 w-4 text-[#D896FF] shrink-0" />
                <span className="text-xs text-[#A1A1AA] truncate">
                  {uploadingCover
                    ? isKm ? "កំពុងផ្ទុកឡើង..." : "Uploading artwork..."
                    : coverName
                    ? coverName
                    : isKm ? "ជ្រើសរើសរូបភាព PNG/JPG សម្រាប់គម្រោង" : "Upload PNG/JPG artwork for this project"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-[#252D5C] bg-[#192044] px-2.5 py-1 text-[11px] font-medium text-[#FAFAFA] shrink-0">
                <Upload className="h-3 w-3" />
                <span>{isKm ? "ផ្ទុកឡើង" : "Upload"}</span>
              </span>
              <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} disabled={uploadingCover} />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-[#252D5C]">
            <button
              type="button"
              disabled={submitting || uploadingCover}
              onClick={() => handleCreate(false)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#252D5C] bg-[#192044] px-4 text-xs font-semibold text-[#FAFAFA] hover:bg-[#252D5C] transition disabled:opacity-50"
            >
              <FolderPlus className="h-4 w-4" />
              <span>{isKm ? "រក្សាទុកជាគម្រោងព្រាង" : "Save as Draft Project"}</span>
            </button>
            <button
              type="button"
              disabled={submitting || uploadingCover}
              onClick={() => handleCreate(true)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#B026FF] hover:bg-[#8A12D6] px-5 text-xs font-semibold text-white shadow-sm shadow-[#B026FF]/25 transition disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              <span>{isKm ? "បង្កើត និងបើកឧបករណ៍" : "Create & Open Production Tool"}</span>
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
