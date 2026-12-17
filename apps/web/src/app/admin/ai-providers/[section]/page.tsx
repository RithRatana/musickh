"use client";

import React from "react";
import { redirect, useParams } from "next/navigation";
import { AdminAiProvidersView, type AiProviderSection } from "@/components/AdminAiProvidersView";

const VALID_SECTIONS = new Set<AiProviderSection>([
  "overview",
  "ai-music",
  "ai-song-cover",
  "ai-lyrics",
  "ai-video",
]);

const LEGACY_REDIRECTS: Record<string, string> = {
  "music-ai": "ai-music",
  "music-video": "ai-video",
  "ai-assistant": "ai-lyrics",
};

export default function AdminAiProvidersSectionPage() {
  const params = useParams<{ section?: string }>();
  const raw = typeof params?.section === "string" ? params.section : "overview";
  if (raw === "other-ai") redirect("/ai-providers");
  if (LEGACY_REDIRECTS[raw]) redirect(`/ai-providers/${LEGACY_REDIRECTS[raw]}`);
  const section: AiProviderSection = VALID_SECTIONS.has(raw as AiProviderSection)
    ? (raw as AiProviderSection)
    : "overview";

  return <AdminAiProvidersView section={section} />;
}
