"use client";

import React from "react";
import { redirect, useParams } from "next/navigation";
import { AdminAiProvidersView, type AiProviderSection } from "@/components/AdminAiProvidersView";
import { AdminAiAgentAccessView } from "@/components/AdminAiAgentAccessView";

const VALID_SECTIONS = new Set<AiProviderSection>(["overview", "music-ai", "music-video", "other-ai", "ai-assistant"]);

export default function AdminAiProvidersSectionPage() {
  const params = useParams<{ section?: string }>();
  const raw = typeof params?.section === "string" ? params.section : "overview";
  if (raw === "other-ai") redirect("/admin/ai-providers");
  const section: AiProviderSection = VALID_SECTIONS.has(raw as AiProviderSection)
    ? (raw as AiProviderSection)
    : "overview";

  if (section === "ai-assistant") {
    return <AdminAiAgentAccessView />;
  }
  return <AdminAiProvidersView section={section} />;
}
