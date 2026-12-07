"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useStudioHref } from "@/lib/use-site-urls";
import { useI18n } from "@/i18n/I18nProvider";

export interface PublicInventoryPageProps {
  titleKm: string;
  titleEn: string;
  descriptionKm: string;
  descriptionEn: string;
  categoryKm: string;
  categoryEn: string;
  studioPath?: string;
  sections?: Array<{ km: string; en: string }>;
}

export function PublicInventoryPage({
  titleKm,
  titleEn,
  descriptionKm,
  descriptionEn,
  categoryKm,
  categoryEn,
  studioPath = "/",
  sections = [],
}: PublicInventoryPageProps) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const studioHref = useStudioHref(studioPath);
  const title = isKm ? titleKm : titleEn;
  const description = isKm ? descriptionKm : descriptionEn;
  const category = isKm ? categoryKm : categoryEn;
  return (
    <PublicPageShell breadcrumbs={[{ labelKm: titleKm, labelEn: titleEn }]}>
      <article className="mx-auto max-w-5xl space-y-10">
        <header className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-7 sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#EC168C]">{category}</p>
          <h1 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
            {title}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-[var(--text-secondary)]">{description}</p>
          <Link href={studioHref} className="btn-primary mt-7 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold">
            {isKm ? "បើកស្ទូឌីយោ" : "Open Studio"} <ArrowRight className="h-4 w-4" />
          </Link>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(sections.length ? sections : [
            { km: "សេចក្ដីណែនាំអំពីមុខងារ", en: "Feature overview" },
            { km: "របៀបប្រើប្រាស់", en: "How it works" },
            { km: "សុវត្ថិភាព និងការអនុញ្ញាត", en: "Safety and authorization" },
          ]).map((section) => (
            <div key={section.en} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5">
              <CheckCircle2 className="h-5 w-5 text-[#EC168C]" />
              <h2 className="mt-4 text-lg font-semibold">{isKm ? section.km : section.en}</h2>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-7 sm:p-9">
          <div className="flex items-center gap-3">
            <Sparkles className="h-5 w-5 text-[#EC168C]" />
            <h2 className="text-xl font-semibold">{isKm ? "ស្វែងយល់បន្ថែម" : "Learn more"}</h2>
          </div>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-[var(--text-secondary)]">
            {isKm
              ? "ទំព័រនេះជាទំព័រព័ត៌មានសាធារណៈ។ ការបង្កើត ឬដំណើរការឯកសារពិត ត្រូវធ្វើនៅ Studio បន្ទាប់ពីចូលគណនី និងមានសិទ្ធិប្រើប្រាស់។"
              : "This public page describes the capability. Protected processing remains in Studio after authentication and authorization."}
          </p>
        </section>
      </article>
    </PublicPageShell>
  );
}
