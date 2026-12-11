"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioWaveform,
  CheckCircle2,
  Cpu,
  Globe,
  HeartHandshake,
  Lock,
  Mail,
  Mic2,
  Music2,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useStudioHref } from "@/lib/use-site-urls";
import { useI18n } from "@/i18n/I18nProvider";

export function AboutView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const studioHomeHref = useStudioHref("/");

  const pillars = [
    {
      icon: Music2,
      title: isKm ? "ការបង្កើតតន្ត្រីដោយ AI" : "AI Music Creation",
      desc: isKm
        ? "បង្កើតបទចម្រៀងដើម ភ្លេងសុទ្ធ ទំនុកច្រៀង ការបន្តបទចម្រៀង និងការកែច្នៃឡើងវិញក្នុងស្ទូឌីយោតែមួយ។"
        : "Generate original songs, backing instrumentals, lyrics ideas, extensions, and arrangements inside one focused studio.",
      href: "/ai-music-generator",
    },
    {
      icon: Mic2,
      title: isKm ? "ស្ទូឌីយោសំឡេងដែលមានការអនុញ្ញាត" : "Consent-First Voice Studio",
      desc: isKm
        ? "ដំណើរការបម្លែងសំឡេង RVC និងគំរូសំឡេងដែលផ្ដោតលើការយល់ព្រមពីម្ចាស់សំឡេង ការត្រួតពិនិត្យសុវត្ថិភាព និងតម្លាភាព។"
        : "Authorized RVC voice conversion and voice library workflows built around explicit voice-owner consent and strict safeguards.",
      href: "/voice-conversion",
    },
    {
      icon: AudioWaveform,
      title: isKm ? "ឧបករណ៍កែច្នៃអូឌីយ៉ូកម្រិតស្ទូឌីយោ" : "Studio Audio Processing",
      desc: isKm
        ? "បំបែកសំឡេងច្រៀង បំបែក Stems ជាផ្នែកៗ សម្អាតសំឡេងរំខាន បម្លែងទម្រង់ឯកសារ និងកាត់តសំឡេងយ៉ាងងាយស្រួល។"
        : "Vocal and multi-stem separation, audio cleanup and enhancement, format conversion, and practical trimming tools.",
      href: "/vocal-separation",
    },
  ];

  const architecturePoints = [
    {
      icon: Cpu,
      title: isKm ? "ប្រព័ន្ធដំណើរការ AI ដាច់ដោយឡែក" : "Isolated AI & Audio Processing",
      desc: isKm
        ? "ការងារដំណើរការ AI និង GPU ត្រូវបានបំបែកដាច់ពីវេបសាយ ដើម្បីធានាល្បឿន ស្ថិរភាព និងសុវត្ថិភាពខ្ពស់។"
        : "The platform is designed to separate web requests from resource-intensive audio jobs where processing workers are enabled; actual availability depends on configured services.",
    },
    {
      icon: Lock,
      title: isKm ? "ការការពារគណនី និងទិន្នន័យ" : "Strict Account & Workspace Security",
      desc: isKm
        ? "បំបែកដាច់រវាងវេបសាយសាធារណៈ Studio អ្នកប្រើប្រាស់ និងប្រព័ន្ធគ្រប់គ្រង ជាមួយការអ៊ិនគ្រីប និងការត្រួតពិនិត្យសិទ្ធិ។"
        : "Public pages, authenticated Studio workspaces, and internal operations are designed as separate areas with access controls based on account roles and sessions.",
    },
    {
      icon: Globe,
      title: isKm ? "រចនាឡើងសម្រាប់ភាសាខ្មែរ និងសកល" : "Built for Khmer & Global Creators",
      desc: isKm
        ? "គាំទ្រភាសាខ្មែរ និងអង់គ្លេសពេញលេញ ទាំងអក្សរ ការណែនាំ និងលំហូរការងារដែលងាយយល់សម្រាប់សិល្បករខ្មែរ។"
        : "Full Khmer and English bilingual experience designed from the ground up for Cambodian musicians, producers, and creators worldwide.",
    },
    {
      icon: ShieldCheck,
      title: isKm ? "ភាពស្មោះត្រង់ និងតម្លាភាព" : "Clear Service Information",
      desc: isKm
        ? "បង្ហាញព័ត៌មានអំពីស្ថានភាពមុខងារ និងផ្ដល់ផ្លូវទាក់ទងជំនួយ ប្រសិនបើការងារមានបញ្ហា។"
        : "Clear feature-availability information and a support path when a processing job encounters a problem.",
    },
  ];

  const ethicsItems = [
    isKm
      ? "ហាមប្រើប្រាស់សំឡេងរបស់អ្នកដទៃដោយគ្មានការយល់ព្រមជាលាយលក្ខណ៍អក្សរពីម្ចាស់សំឡេង។"
      : "No unauthorized voice cloning or impersonation — voice workflows require owner consent.",
    isKm
      ? "គោរពកម្មសិទ្ធិបញ្ញា និងសិទ្ធិអ្នកនិពន្ធរបស់សិល្បករខ្មែរ និងអន្តរជាតិ។"
      : "Respect for copyright, original songwriters, and intellectual property rights.",
    isKm
      ? "ឯកសារអូឌីយ៉ូ និងគម្រោងរបស់អ្នកប្រើប្រាស់ត្រូវបានរក្សាទុកជាឯកជនក្នុងគណនីផ្ទាល់ខ្លួន។"
      : "User audio uploads and generated tracks stay private to your own Studio library by default.",
    isKm
      ? "លើកទឹកចិត្តឱ្យរាយការណ៍មាតិកាដែលសង្ស័យថាបំពាន ដើម្បីឱ្យមានការពិនិត្យតាមព័ត៌មានដែលបានផ្ដល់។"
      : "Users can report suspected violations for review based on the information provided.",
  ];

  return (
    <PublicPageShell>
      {/* 1. Clean Universal Centered Hero */}
      <section className="section-enter relative pt-6 pb-10 sm:pt-10 sm:pb-14 text-center">
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#EC168C]" />
            <span>{isKm ? "អំពី MusicKH AI" : "About MusicKH AI"}</span>
          </div>

          <h1 className="fluid-hero-title font-bold tracking-tight text-[var(--text-primary)]">
            {isKm
              ? "បច្ចេកវិទ្យា AI តន្ត្រី និងសំឡេង សម្រាប់អ្នកបង្កើតសម័យថ្មី"
              : "AI music & voice technology built for modern creators"}
          </h1>

          <p className="fluid-body mx-auto max-w-2xl text-[var(--text-secondary)]">
            {isKm
              ? "MusicKH AI ជួយសិល្បករ អ្នកផលិតភ្លេង និងអ្នកបង្កើតមាតិកា ប្រែក្លាយគំនិតតន្ត្រីទៅជាស្នាដៃពិតប្រាកដ បានលឿន រលូន និងគោរពសិទ្ធិម្ចាស់សំឡេង។"
              : "MusicKH AI helps artists, producers, and creators turn musical ideas into finished audio — with speed, studio craft, and consent-first safeguards."}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href={studioHomeHref}
              className="btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold"
            >
              <Sparkles className="h-4 w-4" />
              {isKm ? "បើក MusicKH AI Studio" : "Open MusicKH AI Studio"}
            </Link>
            <Link
              href="/features"
              className="btn-secondary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-6 text-sm font-medium"
            >
              {isKm ? "មើលមុខងារទាំងអស់" : "Explore Features"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Clean 3-column summary strip */}
        <div className="mx-auto mt-12 max-w-4xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
          {[
            {
              label: isKm ? "ឧបករណ៍ស្នូល" : "Core Studio Suite",
              value: isKm ? "តន្ត្រី · សំឡេង · អូឌីយ៉ូ" : "Music · Voice · Audio",
            },
            {
              label: isKm ? "គោលការណ៍សំឡេង" : "Voice Safeguards",
              value: isKm ? "ផ្ដោតលើការអនុញ្ញាត 100%" : "Consent-First RVC",
            },
            {
              label: isKm ? "ការគាំទ្រភាសា" : "Localization",
              value: isKm ? "ខ្មែរ & English ពេញលេញ" : "Native Khmer & English",
            },
          ].map((item) => (
            <div key={item.label} className="px-6 py-5 text-center space-y-1">
              <div className="text-xs text-[var(--text-muted)]">{item.label}</div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">{item.value}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Vision & Mission */}
      <section className="cascade-drop grid gap-5 md:grid-cols-2">
        <article className="studio-panel rounded-xl p-6 sm:p-8 space-y-4">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#EC168C]/25 bg-[#EC168C]/10 text-[#EC168C]">
            <Target className="h-5 w-5" />
          </span>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            {isKm ? "ចក្ខុវិស័យរបស់យើង" : "Our Vision"}
          </h2>
          <p className="text-sm leading-7 text-[var(--text-secondary)]">
            {isKm
              ? "ក្លាយជាមជ្ឈមណ្ឌលបច្ចេកវិទ្យាតន្ត្រី AI ឈានមុខគេសម្រាប់សហគមន៍ខ្មែរ និងតំបន់ ដែលភ្ជាប់អត្តសញ្ញាណតន្ត្រីខ្មែរ ជាមួយឧបករណ៍ផលិតសំឡេងទំនើបលំដាប់អន្តរជាតិ។"
              : "To build the leading AI music and voice workspace for Cambodia and beyond — bridging Khmer musical heritage with modern, studio-grade audio production tools."}
          </p>
        </article>

        <article className="studio-panel rounded-xl p-6 sm:p-8 space-y-4">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#00B8CC]/25 bg-[#00B8CC]/10 text-[#00B8CC]">
            <HeartHandshake className="h-5 w-5" />
          </span>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            {isKm ? "បេសកកម្មរបស់យើង" : "Our Mission"}
          </h2>
          <p className="text-sm leading-7 text-[var(--text-secondary)]">
            {isKm
              ? "បង្កើតកន្លែងការងារច្នៃប្រឌិតដែលងាយប្រើ មានសុវត្ថិភាព និងគោរពការអនុញ្ញាតម្ចាស់សំឡេង ដើម្បីឱ្យអ្នកគ្រប់គ្នាអាចសាកល្បង រៀបចំ និងផលិតតន្ត្រីប្រកបដោយគុណភាព។"
              : "To provide an accessible, secure, and consent-respecting creative workspace where anyone can ideate, separate, enhance, and produce high-quality music."}
          </p>
        </article>
      </section>

      {/* 3. What We Build (3 Core Pillars) */}
      <section className="space-y-6">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#EC168C]">
            {isKm ? "អ្វីដែលយើងបង្កើត" : "What We Build"}
          </p>
          <h2 className="fluid-h2 font-bold text-[var(--text-primary)]">
            {isKm ? "ប្រព័ន្ធអេកូឡូស៊ីតន្ត្រី AI ពេញលេញក្នុងកន្លែងតែមួយ" : "One unified ecosystem for music, voice & audio"}
          </h2>
        </div>

        <div className="cascade-drop grid gap-5 md:grid-cols-3">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article key={pillar.title} className="studio-panel flex h-full flex-col rounded-xl p-6 space-y-4">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[#EC168C]">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="text-base font-bold text-[var(--text-primary)]">{pillar.title}</h3>
                <p className="flex-1 text-sm leading-6 text-[var(--text-secondary)]">{pillar.desc}</p>
                <div className="pt-1">
                  <Link
                    href={pillar.href}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EC168C] hover:underline"
                  >
                    {isKm ? "ស្វែងយល់បន្ថែម" : "Learn more"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. Engineering & Security Standards */}
      <section className="space-y-6">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#00B8CC]">
            {isKm ? "ស្ដង់ដាបច្ចេកវិទ្យា" : "Platform Standards"}
          </p>
          <h2 className="fluid-h2 font-bold text-[var(--text-primary)]">
            {isKm ? "បង្កើតឡើងដោយគិតគូរពីស្ថិរភាព និងសុវត្ថិភាពជាចម្បង" : "Engineered for reliability, privacy & clarity"}
          </h2>
        </div>

        <div className="cascade-drop grid gap-4 sm:grid-cols-2">
          {architecturePoints.map((point) => {
            const Icon = point.icon;
            return (
              <div key={point.title} className="studio-panel flex items-start gap-4 rounded-xl p-5">
                <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[#EC168C]">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">{point.title}</h3>
                  <p className="text-xs leading-6 text-[var(--text-secondary)]">{point.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Ethical AI & Copyright Pledge */}
      <section className="studio-panel rounded-xl p-6 sm:p-8 lg:p-10 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-500">
              <ShieldCheck className="h-4 w-4" />
              {isKm ? "ការប្តេជ្ញាចិត្តផ្នែកក្រមសីលធម៌ AI" : "Responsible AI Commitment"}
            </div>
            <h2 className="text-xl font-bold text-[var(--text-primary)]">
              {isKm ? "ការការពារសិទ្ធិសិល្បករ និងភាពឯកជនរបស់អ្នក" : "Protecting artist rights and user privacy"}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <Link href="/privacy" className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-[var(--text-secondary)] hover:border-[#EC168C]/40 hover:text-[var(--text-primary)] transition">
              {isKm ? "គោលការណ៍ឯកជនភាព" : "Privacy"}
            </Link>
            <Link href="/terms" className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-[var(--text-secondary)] hover:border-[#EC168C]/40 hover:text-[var(--text-primary)] transition">
              {isKm ? "លក្ខខណ្ឌប្រើប្រាស់" : "Terms"}
            </Link>
            <Link href="/copyright" className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-[var(--text-secondary)] hover:border-[#EC168C]/40 hover:text-[var(--text-primary)] transition">
              {isKm ? "សិទ្ធិអ្នកនិពន្ធ" : "Copyright"}
            </Link>
          </div>
        </div>

        <ul className="grid gap-3.5 sm:grid-cols-2 text-sm text-[var(--text-secondary)]">
          {ethicsItems.map((line) => (
            <li key={line} className="flex items-start gap-2.5 leading-6">
              <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>

            {/* 6. How creators use MusicKH AI */}
      <section className="space-y-6">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#EC168C]">{isKm ? "របៀបប្រើប្រាស់" : "How It Works"}</p>
          <h2 className="fluid-h2 font-bold text-[var(--text-primary)]">{isKm ? "ពីគំនិតដំបូង ទៅជាស្នាដៃសំឡេងរបស់អ្នក" : "Move from an idea to your own audio creation"}</h2>
          <p className="text-sm leading-7 text-[var(--text-secondary)]">
            {isKm ? "MusicKH AI ត្រូវបានរៀបចំជាលំហូរការងារងាយយល់ ដោយអ្នកអាចជ្រើសរើសឧបករណ៍តាមគោលបំណង ហើយត្រួតពិនិត្យលទ្ធផលមុនយកទៅប្រើប្រាស់។" : "MusicKH AI is organized around clear creative workflows. Choose a tool for your goal, provide material you have the right to use, and review the result before using it."}
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { number: "01", title: isKm ? "ស្វែងរកឧបករណ៍" : "Choose a workflow", description: isKm ? "ស្វែងយល់ពី Music Generation, Voice និង Audio Tools ដើម្បីជ្រើសរើសមុខងារដែលសមស្របនឹងគម្រោងរបស់អ្នក។" : "Explore music generation, voice, and audio tools to find the workflow that fits your project." },
            { number: "02", title: isKm ? "ធ្វើការនៅ Studio" : "Create in Studio", description: isKm ? "បើក Studio ហើយផ្ដល់ Prompt ឬឯកសារដែលចាំបាច់ ដោយគោរពសិទ្ធិ និងការយល់ព្រមរបស់ម្ចាស់មាតិកា។" : "Open Studio and provide the prompts or source files required, respecting the rights and consent of content owners." },
            { number: "03", title: isKm ? "ស្ដាប់ និងពិនិត្យលទ្ធផល" : "Review your result", description: isKm ? "ស្ដាប់ ពិនិត្យគុណភាព និងសិទ្ធិប្រើប្រាស់ មុនពេលទាញយក ចែករំលែក ឬបោះពុម្ពផ្សាយ។" : "Listen, check quality and usage rights, and make sure the result is suitable before downloading or publishing it." },
          ].map((step) => (
            <article key={step.number} className="studio-panel rounded-xl p-6 space-y-3">
              <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-lg border border-[#EC168C]/25 bg-[#EC168C]/10 px-2 text-xs font-bold text-[#EC168C]">{step.number}</span>
              <h3 className="text-base font-bold text-[var(--text-primary)]">{step.title}</h3>
              <p className="text-sm leading-7 text-[var(--text-secondary)]">{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 7. Principles and transparent availability */}
      <section className="grid gap-5 lg:grid-cols-2">
        <article className="studio-panel rounded-xl p-6 sm:p-8 space-y-4">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">{isKm ? "គោលការណ៍ដែលយើងប្រកាន់ខ្ជាប់" : "Principles We Work By"}</h2>
          <ul className="space-y-3 text-sm leading-7 text-[var(--text-secondary)]">
            {[
              isKm ? "ភាពច្នៃប្រឌិត៖ ផ្ដល់ឧបករណ៍ជួយបម្លែងគំនិតទៅជាការងារសំឡេង។" : "Creativity: provide tools that help turn ideas into audio work.",
              isKm ? "ការយល់ព្រម៖ មិនគាំទ្រការប្រើសំឡេង ឬមាតិកាដែលគ្មានសិទ្ធិ។" : "Consent: do not misuse voices or content without authorization.",
              isKm ? "ភាពច្បាស់លាស់៖ បញ្ជាក់ថាមុខងារខ្លះអាចមានកម្រិត ឬមិនទាន់បើក។" : "Clarity: communicate when a feature is limited or not yet available.",
              isKm ? "ការទទួលខុសត្រូវ៖ អ្នកបង្កើតត្រូវពិនិត្យលទ្ធផលមុនប្រើប្រាស់។" : "Responsibility: creators review outputs before putting them to use.",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-[#EC168C]" /><span>{item}</span></li>
            ))}
          </ul>
        </article>
        <article className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 sm:p-8 space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">{isKm ? "ភាពអាចប្រើប្រាស់បាន និងតម្លាភាព" : "Availability & Transparency"}</h2>
          <p className="text-sm leading-7 text-[var(--text-secondary)]">
            {isKm ? "មុខងារ AI អាចអាស្រ័យលើស្ថានភាពប្រព័ន្ធ ម៉ូដែល និងការថែទាំ។ មុខងារដែលបង្ហាញនៅលើគេហទំព័រមិនមានន័យថាគ្រប់មុខងារដំណើរការគ្រប់ពេល ឬធានាលទ្ធផលដូចគ្នាទេ។ សូមពិនិត្យស្ថានភាព និងការណែនាំនៅក្នុង Studio មុនចាប់ផ្ដើមការងារ។" : "AI features may depend on system status, model availability, and maintenance. A feature listed on the website is not a promise of uninterrupted availability or identical results every time. Check the status and guidance in Studio before starting a job."}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link href="/terms" className="text-xs font-semibold text-[#EC168C] hover:underline">{isKm ? "អានលក្ខខណ្ឌប្រើប្រាស់" : "Read the Terms"}</Link>
            <span className="text-[var(--text-muted)]">·</span>
            <Link href="/help" className="text-xs font-semibold text-[#EC168C] hover:underline">{isKm ? "មជ្ឈមណ្ឌលជំនួយ" : "Help Center"}</Link>
          </div>
        </article>
      </section>

      {/* 8. Contact & Closing CTA */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-6 py-12 text-center sm:px-12 space-y-5">
        <h2 className="fluid-cta-title font-bold text-[var(--text-primary)]">
          {isKm ? "មានសំណួរ ឬចង់សហការជាមួយ MusicKH AI?" : "Have questions or want to collaborate?"}
        </h2>
        <p className="mx-auto max-w-xl text-sm leading-7 text-[var(--text-secondary)]">
          {isKm
            ? "ក្រុមការងាររបស់យើងរីករាយស្វាគមន៍មតិកែលម្អ សំណួរបច្ចេកទេស និងការសហការពីសិល្បករ និងដៃគូទាំងអស់។"
            : "We welcome feedback, technical questions, voice-model partnerships, and creator collaborations."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <a
            href="mailto:support@rithratana.com"
            className="btn-secondary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-xs font-semibold"
          >
            <Mail className="h-4 w-4 text-[#EC168C]" />
            <span>support@rithratana.com</span>
          </a>
          <Link
            href="/help/contact"
            className="btn-secondary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-xs font-semibold"
          >
            {isKm ? "ទំព័រទាក់ទងជំនួយ" : "Contact Form"}
          </Link>
          <Link
            href={studioHomeHref}
            className="btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-6 text-xs font-semibold"
          >
            <Sparkles className="h-4 w-4" />
            {isKm ? "ចាប់ផ្ដើមប្រើ Studio" : "Launch Studio"}
          </Link>
        </div>
      </section>
    </PublicPageShell>
  );
}
