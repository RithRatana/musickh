"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  Mail,
  Megaphone,
  MessageSquarePlus,
  Mic2,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { apiFetch } from "@/lib/api";
import { useStudioHref } from "@/lib/use-site-urls";
import { useI18n } from "@/i18n/I18nProvider";

interface PublicAnnouncement {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  created_at: string;
}

export function CommunityView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const studioHomeHref = useStudioHref("/");
  const [announcements, setAnnouncements] = useState<PublicAnnouncement[]>([]);

  useEffect(() => {
    let active = true;
    apiFetch<{ items?: PublicAnnouncement[] }>("/public/announcements?limit=6")
      .then((res) => {
        if (active && Array.isArray(res?.items)) {
          setAnnouncements(res.items);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const guidelines = [
    {
      icon: Mic2,
      title: isKm ? "ការយល់ព្រមពីម្ចាស់សំឡេងជាចម្បង" : "Voice-Owner Consent First",
      desc: isKm
        ? "ប្រើប្រាស់តែម៉ូដែលសំឡេងដែលមានការអនុញ្ញាត ឬសំឡេងផ្ទាល់ខ្លួនរបស់អ្នកប៉ុណ្ណោះ។"
        : "Only use authorized voice models or voices for which you hold explicit written consent.",
    },
    {
      icon: ShieldCheck,
      title: isKm ? "គោរពកម្មសិទ្ធិបញ្ញា" : "Respect Original Copyright",
      desc: isKm
        ? "ផ្តល់កិត្តិយសដល់អ្នកនិពន្ធ តន្ត្រីករ និងមិនបំពានសិទ្ធិស្នាដៃរបស់អ្នកដទៃ។"
        : "Credit original songwriters and never upload or distribute infringing copyrighted masters.",
    },
    {
      icon: HeartHandshake,
      title: isKm ? "សហគមន៍ប្រកបដោយការគោរព" : "Constructive Creator Culture",
      desc: isKm
        ? "ចែករំលែកមតិកែលម្អ បទពិសោធន៍ Prompt និងបច្ចេកទេស Mixing ដោយភាពរួសរាយ និងវិជ្ជមាន។"
        : "Share constructive feedback, Khmer genre ideas, and audio production techniques respectfully.",
    },
    {
      icon: CheckCircle2,
      title: isKm ? "តម្លាភាពនៃការប្រើប្រាស់ AI" : "Honest AI Disclosure",
      desc: isKm
        ? "បញ្ជាក់ឱ្យច្បាស់នៅពេលចែករំលែកស្នាដៃដែលប្រើប្រាស់បច្ចេកវិទ្យា AI ជំនួយ។"
        : "Be transparent when sharing AI-assisted music or voice productions with listeners.",
    },
  ];

  return (
    <PublicPageShell>
      {/* Clean Centered Editorial Hero */}
      <section className="section-enter pt-6 pb-10 sm:pt-10 sm:pb-14 text-center">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <Users className="h-3.5 w-3.5 text-[#EC168C]" />
            <span>{isKm ? "សហគមន៍ MusicKH AI" : "MusicKH AI Community"}</span>
          </div>

          <h1 className="fluid-hero-title font-bold tracking-tight text-[var(--text-primary)]">
            {isKm
              ? "ភ្ជាប់ទំនាក់ទំនងជាមួយសិល្បករ និងអ្នកបង្កើតតន្ត្រីខ្មែរ"
              : "Built Together with Khmer & Global Music Creators"}
          </h1>

          <p className="fluid-body mx-auto max-w-2xl text-[var(--text-secondary)]">
            {isKm
              ? "តាមដានសេចក្តីប្រកាសថ្មីៗ ចូលរួមផ្តល់មតិកែលម្អ ស្នើសុំមុខងារថ្មីៗ និងសហការបង្កើតម៉ូដែលសំឡេងដែលមានការអនុញ្ញាត។"
              : "Follow official platform updates, suggest new Khmer music styles, and partner with us on authorized voice models."}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href={studioHomeHref}
              className="btn-primary inline-flex min-h-11 items-center gap-2 rounded-xl px-6 text-sm font-semibold"
            >
              <Sparkles className="h-4 w-4" />
              {isKm ? "ចូលរួមក្នុង Studio" : "Join in Studio"}
            </Link>
            <Link
              href="/discover"
              className="btn-secondary inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-medium"
            >
              {isKm ? "ស្វែងរករចនាប័ទ្មតន្ត្រី" : "Explore Styles"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Live Official Announcements */}
      <section className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#EC168C]" />
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {isKm ? "សេចក្តីប្រកាស និងព័ត៌មានថ្មីៗពីក្រុមការងារ" : "Official Announcements & Releases"}
            </h2>
          </div>
          <Link href="/documentation" className="text-xs font-semibold text-[#EC168C] hover:underline">
            {isKm ? "ឯកសារណែនាំ →" : "Docs →"}
          </Link>
        </div>

        {announcements.length > 0 ? (
          <div className="cascade-drop grid gap-4 md:grid-cols-3">
            {announcements.map((item) => (
              <article key={item.id} className="studio-panel flex h-full flex-col rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider">
                  <span className="rounded-md border border-[#EC168C]/30 bg-[#EC168C]/10 px-2.5 py-0.5 text-[#EC168C]">
                    {item.category}
                  </span>
                  {item.created_at && (
                    <span className="text-[var(--text-muted)] tabular-nums">
                      {new Date(item.created_at).toLocaleDateString(isKm ? "km-KH" : "en-US")}
                    </span>
                  )}
                </div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">{item.title}</h3>
                <p className="flex-1 text-xs leading-6 text-[var(--text-secondary)]">{item.description}</p>
              </article>
            ))}
          </div>
        ) : (
          <div className="studio-panel rounded-xl border-dashed p-8 text-center space-y-3">
            <p className="mx-auto max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">
              {isKm
                ? "សេចក្តីប្រកាសផ្លូវការអំពីការអាប់ដេតម៉ូដែលសំឡេង មុខងារ Studio ថ្មីៗ និងព្រឹត្តិការណ៍សហគមន៍នឹងបង្ហាញនៅទីនេះដោយស្វ័យប្រវត្តិ។"
                : "Official releases covering new voice models, Studio upgrades, and creator showcases will appear here automatically as published."}
            </p>
          </div>
        )}
      </section>

      {/* Community Guidelines */}
      <section className="space-y-5">
        <h2 className="text-lg font-bold text-[var(--text-primary)]">
          {isKm ? "គោលការណ៍សហគមន៍ និងក្រមសីលធម៌" : "Community Guidelines & Creator Standards"}
        </h2>
        <div className="cascade-drop grid gap-4 sm:grid-cols-2">
          {guidelines.map((g) => {
            const Icon = g.icon;
            return (
              <div key={g.title} className="studio-panel flex items-start gap-4 rounded-xl p-5">
                <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[#EC168C]">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">{g.title}</h3>
                  <p className="text-xs leading-6 text-[var(--text-secondary)]">{g.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ways to Collaborate */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 sm:p-10 text-center space-y-4">
        <h2 className="text-xl font-bold text-[var(--text-primary)]">
          {isKm ? "ចង់ស្នើសុំមុខងារ ឬក្លាយជាដៃគូសំឡេង (Voice Partner)?" : "Want to Suggest a Feature or Partner with Us?"}
        </h2>
        <p className="mx-auto max-w-xl text-sm leading-7 text-[var(--text-secondary)]">
          {isKm
            ? "ផ្ញើសំណើ ឬទាក់ទងមកក្រុមការងារ MusicKH AI ដោយផ្ទាល់តាមទំព័រជំនួយ ឬអ៊ីមែលខាងក្រោម។"
            : "Send your feedback, feature ideas, or authorized voice partnership inquiries directly to our team."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Link
            href="/help/contact"
            className="btn-primary inline-flex min-h-10 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>{isKm ? "ផ្ញើមតិកែលម្អ / សំណើ" : "Send Feedback"}</span>
          </Link>
          <a
            href="mailto:support@rithratana.com"
            className="btn-secondary inline-flex min-h-10 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
          >
            <Mail className="h-3.5 w-3.5 text-[#EC168C]" />
            <span>support@rithratana.com</span>
          </a>
        </div>
      </section>
    </PublicPageShell>
  );
}
