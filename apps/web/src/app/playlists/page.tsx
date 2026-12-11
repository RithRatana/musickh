"use client";

import React from "react";
import Link from "next/link";
import { ListMusic, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useI18n } from "@/i18n/I18nProvider";

export default function PlaylistsPage() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto py-12 px-4">
        <div className="rounded-xl border border-[#252D5C] bg-[#121733] p-8 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-xl bg-[#B026FF]/15 border border-[#B026FF]/30 flex items-center justify-center">
            <ListMusic className="h-6 w-6 text-[#D896FF]" />
          </div>
          <h1 className="text-xl font-bold text-[#FAFAFA]">
            {isKm ? "បញ្ជីចាក់របស់ខ្ញុំ" : "My Playlists"}
          </h1>
          <p className="text-sm text-[#A1A1AA] max-w-md mx-auto">
            {isKm
              ? "មុខងារបញ្ជីចាក់កំពុងស្ថិតក្រោមការរៀបចំប្រព័ន្ធខាងក្រោយ។ អ្នកអាចស្តាប់ និងរៀបចំបទចម្រៀងរបស់អ្នកនៅក្នុង បទចម្រៀងទាំងអស់ និង គម្រោង។"
              : "Custom playlist curation is currently being prepared on the backend. You can browse and organize your tracks in All Songs and Projects."}
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <Link
              href="/library"
              className="inline-flex items-center gap-2 rounded-xl bg-[#B026FF] hover:bg-[#8A12D6] px-4 py-2 text-xs font-semibold text-white transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isKm ? "ទៅកាន់បទចម្រៀងទាំងអស់" : "Browse All Songs"}
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
