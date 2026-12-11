"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, AudioWaveform, BookOpen, CheckCircle2, ChevronDown, Disc3, FileAudio, FileText, Mic2, Music2, Scissors, Sparkles, Wand2 } from "lucide-react";
import { LandingNavbar } from "@/components/LandingNavbar";
import { PublicFooter } from "@/components/PublicFooter";
import { apiFetch } from "@/lib/api";
import { useStudioHref } from "@/lib/use-site-urls";
import { usePublicPricingEnabled } from "@/lib/use-public-pricing";
import { useI18n } from "@/i18n/I18nProvider";

interface PublicAnnouncement {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  created_at: string;
}

type Bilingual = { en: string; km: string };
type Tool = Bilingual & { description: Bilingual; href: string; studioPath?: string; icon: typeof Sparkles };

const musicTools: Tool[] = [
  { en: "AI Music Generator", km: "បង្កើតតន្ត្រី AI", description: { en: "Explore the public music creation workflow.", km: "ស្វែងយល់អំពីដំណើរការបង្កើតតន្ត្រី AI។" }, href: "/ai-music-generator", studioPath: "/create", icon: Sparkles },
  { en: "Lyrics Generator", km: "បង្កើតទំនុកច្រៀង", description: { en: "Shape lyrics and song ideas for Studio.", km: "រៀបចំទំនុកច្រៀង និងគំនិតបទចម្រៀងសម្រាប់ស្ទូឌីយោ។" }, href: "/lyrics-generator", studioPath: "/dashboard/lyrics-studio", icon: FileText },
  { en: "Instrumental Generator", km: "បង្កើតតន្ត្រីឥតសំឡេងច្រៀង", description: { en: "Explore instrumental music creation.", km: "ស្វែងយល់អំពីការបង្កើតភ្លេងសុទ្ធ។" }, href: "/instrumental-generator", studioPath: "/create", icon: Disc3 },
  { en: "Song Extension", km: "បន្តបទចម្រៀង", description: { en: "Continue a musical idea inside Studio.", km: "បន្តគំនិតបទចម្រៀងនៅក្នុងស្ទូឌីយោ។" }, href: "/song-extension", studioPath: "/create", icon: Music2 },
  { en: "Music Remix", km: "កែច្នៃបទចម្រៀងឡើងវិញ", description: { en: "Explore new arrangements for your ideas.", km: "ស្វែងយល់អំពីការកែច្នៃគំនិតតន្ត្រីជាកំណែថ្មី។" }, href: "/music-remix", studioPath: "/create", icon: Wand2 },
  { en: "Music Cover Generator", km: "បង្កើតបទចម្រៀង Cover", description: { en: "Learn about authorized cover workflows.", km: "ស្វែងយល់អំពីដំណើរការ Cover ដែលមានការអនុញ្ញាត។" }, href: "/music-cover-generator", studioPath: "/voice-conversion", icon: Mic2 },
];

const voiceTools: Tool[] = [
  { en: "Voice Cloning (TTS)", km: "ក្លូនសំឡេង", description: { en: "Authorized cloned-voice concepts and safeguards.", km: "គោលការណ៍ និងសុវត្ថិភាពសំឡេងក្លូនដែលមានការអនុញ្ញាត។" }, href: "/voice-cloning", studioPath: "/voice-studio", icon: Mic2 },
  { en: "Voice Conversion (RVC)", km: "បម្លែងសំឡេង", description: { en: "Learn how authorized RVC conversion works.", km: "ស្វែងយល់អំពីការបម្លែងសំឡេង RVC ដែលមានការអនុញ្ញាត។" }, href: "/voice-conversion", studioPath: "/voice-conversion", icon: AudioWaveform },
  { en: "Text to Speech", km: "បម្លែងអត្ថបទទៅជាសំឡេង", description: { en: "Explore text-to-speech workflows.", km: "ស្វែងយល់អំពីដំណើរការបម្លែងអត្ថបទទៅជាសំឡេង។" }, href: "/text-to-speech", studioPath: "/voice-studio", icon: FileText },
  { en: "Voice Library", km: "បណ្ណាល័យសំឡេង", description: { en: "Browse the public voice library overview.", km: "ស្វែងយល់អំពីបណ្ណាល័យសំឡេងសាធារណៈ។" }, href: "/voice-library", studioPath: "/voice-studio/models", icon: BookOpen },
];

const audioTools: Tool[] = [
  { en: "Vocal Separation", km: "បំបែកសំឡេងច្រៀង", description: { en: "Explore vocal and instrumental separation.", km: "ស្វែងយល់អំពីការបំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធ។" }, href: "/vocal-separation", studioPath: "/separation", icon: AudioWaveform },
  { en: "Stem Separation", km: "បំបែកសំឡេងជាផ្នែកៗ", description: { en: "Learn about multi-stem audio workflows.", km: "ស្វែងយល់អំពីការបំបែកសំឡេងជាផ្នែកៗ។" }, href: "/stem-separation", studioPath: "/separation", icon: Disc3 },
  { en: "Audio Enhancer", km: "បង្កើនគុណភាពសំឡេង", description: { en: "Explore audio cleanup and enhancement.", km: "ស្វែងយល់អំពីការសម្អាត និងកែលម្អសំឡេង។" }, href: "/audio-enhancer", studioPath: "/dashboard/audio-enhancement", icon: Wand2 },
  { en: "Audio Converter", km: "បម្លែងទម្រង់ឯកសារសំឡេង", description: { en: "Learn about supported audio conversion workflows.", km: "ស្វែងយល់អំពីការបម្លែងទម្រង់សំឡេងដែលមាន។" }, href: "/audio-converter", studioPath: "/convert-audio", icon: FileAudio },
  { en: "Audio Trimmer", km: "កាត់តសំឡេង", description: { en: "Explore practical audio trimming workflows.", km: "ស្វែងយល់អំពីដំណើរការកាត់តសំឡេង។" }, href: "/audio-trimmer", studioPath: "/dashboard/music-editor", icon: Scissors },
];

const faqItems: Array<Bilingual & { answer: Bilingual }> = [
  { en: "What is MusicKH AI?", km: "តើ MusicKH AI ជាអ្វី?", answer: { en: "MusicKH AI is a public website for exploring music, voice, and audio workflows, connected to a separate authenticated Studio.", km: "MusicKH AI គឺជាគេហទំព័រសម្រាប់ស្វែងយល់អំពីដំណើរការតន្ត្រី សំឡេង និងអូឌីយ៉ូ ដែលភ្ជាប់ទៅកាន់ស្ទូឌីយោដែលត្រូវចូលគណនី។" } },
  { en: "Where does actual AI processing happen?", km: "តើការដំណើរការ AI ពិតប្រាកដកើតឡើងនៅឯណា?", answer: { en: "Protected creation and processing happen in Studio after authentication and authorization.", km: "ការបង្កើត និងដំណើរការដែលមានការការពារ កើតឡើងនៅក្នុងស្ទូឌីយោ បន្ទាប់ពីចូលគណនី និងមានសិទ្ធិ។" } },
  { en: "Can I explore the website without an account?", km: "តើខ្ញុំអាចស្វែងយល់ពីគេហទំព័រដោយមិនមានគណនីបានទេ?", answer: { en: "Yes. The public website and informational tool pages are available without authentication.", km: "បាន។ គេហទំព័រសាធារណៈ និងទំព័រព័ត៌មានឧបករណ៍ អាចចូលមើលបានដោយមិនចាំបាច់ចូលគណនី។" } },
  { en: "Are voice tools available for every voice?", km: "តើឧបករណ៍សំឡេងអាចប្រើជាមួយសំឡេងគ្រប់ប្រភេទទេ?", answer: { en: "Voice workflows require appropriate model availability, input validation, and voice-owner consent. Do not use a voice without authorization.", km: "ដំណើរការសំឡេងត្រូវការគំរូសំឡេងដែលមាន ការត្រួតពិនិត្យឯកសារ និងការយល់ព្រមពីម្ចាស់សំឡេង។ មិនត្រូវប្រើសំឡេងដោយគ្មានការអនុញ្ញាតទេ។" } },
];

const whyItems: Array<Bilingual & { icon: typeof Sparkles }> = [
  { en: "AI-powered music creation", km: "ការបង្កើតតន្ត្រីដោយ AI", icon: Sparkles },
  { en: "Voice tools with authorization safeguards", km: "ឧបករណ៍សំឡេងដែលមានការការពារការអនុញ្ញាត", icon: Mic2 },
  { en: "Practical audio processing workflows", km: "ដំណើរការកែច្នៃសំឡេងដែលអាចប្រើប្រាស់បាន", icon: AudioWaveform },
  { en: "One centralized creative workspace", km: "កន្លែងការងារច្នៃប្រឌិតកណ្ដាលមួយ", icon: CheckCircle2 },
];

function getLocalizedPublicHref(href: string, isKm: boolean): string {
  if (!isKm || !href.startsWith("/") || href.startsWith("//")) return href;
  if (href === "/kh" || href.startsWith("/kh/")) return href;
  return href === "/" ? "/kh" : `/kh${href}`;
}

function SectionHeading({ eyebrow, title, description }: { eyebrow: Bilingual; title: Bilingual; description?: Bilingual }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  return <div className="mx-auto max-w-3xl text-center"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent-pink)]">{isKm ? eyebrow.km : eyebrow.en}</p><h2 className="fluid-h2 mt-3 font-bold text-[var(--text-primary)]">{isKm ? title.km : title.en}</h2>{description && <p className="mt-4 text-sm leading-7 text-[var(--text-secondary)]">{isKm ? description.km : description.en}</p>}</div>;
}

function ToolCard({ tool }: { tool: Tool }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const Icon = tool.icon;
  const studioToolHref = useStudioHref(tool.studioPath || "/");
  return <article className="card-hover studio-panel flex h-full flex-col rounded-xl p-5"><div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--accent-pink)]"><Icon className="h-5 w-5" /></span><span className="rounded-full border border-[var(--border-subtle)] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">AI</span></div><h3 className="mt-5 text-base font-semibold text-[var(--text-primary)]">{isKm ? tool.km : tool.en}</h3><p className="mt-2 flex-1 text-sm leading-6 text-[var(--text-secondary)]">{isKm ? tool.description.km : tool.description.en}</p><div className="mt-5 flex flex-wrap items-center gap-3 text-xs font-semibold"><Link href={getLocalizedPublicHref(tool.href, isKm)} className="text-[var(--accent-pink)] hover:underline">{isKm ? "ស្វែងយល់" : "Learn More"}</Link>{tool.studioPath && <Link href={studioToolHref} className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">{isKm ? "សាកល្បង" : "Try Now"}<ArrowRight className="h-3.5 w-3.5" /></Link>}</div></article>;
}

export function HomepageView() {
  const { locale, t } = useI18n();
  const isKm = locale === "km";
  const studioHomeHref = useStudioHref("/");
  const publicPricingEnabled = usePublicPricingEnabled();
  const [announcements, setAnnouncements] = useState<PublicAnnouncement[]>([]);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    let active = true;
    apiFetch<{ items?: PublicAnnouncement[] }>("/public/announcements?limit=3")
      .then((res) => {
        if (active && Array.isArray(res?.items)) {
          setAnnouncements(res.items);
        }
      })
      .catch(() => {
        // Keep honest fallback when API is offline
      });
    return () => {
      active = false;
    };
  }, []);

  return <div className="public-shell-layout min-h-screen overflow-x-clip bg-[var(--bg-canvas)] text-[var(--text-primary)]"><LandingNavbar /><main className="cascade-children relative site-container pt-[104px] pb-16 sm:pt-[120px]">
    <section className="section-enter relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-6 py-16 sm:px-10 lg:px-16 lg:py-24"><div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[var(--accent-pink)]/10 blur-3xl" /><div className="relative grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]"><div className="max-w-2xl cascade-drop"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-pink)]">MusicKH AI · Public Website</p><h1 className="fluid-hero-title mt-5 font-bold">{t("landing.heroTitle")}</h1><p className="fluid-body mt-6 max-w-xl text-[var(--text-secondary)]">{t("landing.heroSubtitle")}</p><div className="mt-8 flex flex-col gap-3 sm:flex-row"><Link href={studioHomeHref} className="btn-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold"><Sparkles className="h-4 w-4" />{isKm ? "បើកស្ទូឌីយោ" : "Open Studio"}</Link><a href="#ai-tools" className="btn-secondary inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-medium"><Music2 className="h-4 w-4" />{isKm ? "ស្វែងយល់អំពីឧបករណ៍ AI" : "Explore AI Tools"}</a></div></div><div className="cascade-drop rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-[0_24px_70px_rgba(0,0,0,0.2)]" aria-label={isKm ? "ទិដ្ឋភាពរលកសំឡេង" : "Audio waveform visual"}><div className="flex items-center justify-between text-xs text-[var(--text-muted)]"><span>MusicKH AI</span><span>Public → Studio</span></div><div className="mt-10 flex h-32 items-center gap-1" aria-hidden="true">{[24,42,68,38,82,96,55,76,48,90,62,36,72,52,88,44,66,30,78,56].map((height,index)=><span key={index} className="section-enter flex-1 rounded-full bg-[var(--accent-pink)]/80" style={{height:`${height}%`,opacity:0.45+(index%4)*0.12,animationDelay:`${180+index*28}ms`}} />)}</div><div className="cascade-drop mt-6 grid grid-cols-3 gap-2 text-center text-[10px] text-[var(--text-muted)]"><span className="rounded-lg border border-[var(--border-subtle)] p-2">Music</span><span className="rounded-lg border border-[var(--border-subtle)] p-2">Voice</span><span className="rounded-lg border border-[var(--border-subtle)] p-2">Audio</span></div></div></div></section>
    <section id="ai-tools" className="scroll-mt-28 space-y-8 pt-20"><SectionHeading eyebrow={{en:"Create",km:"បង្កើត"}} title={{en:"AI Music Creation",km:"ការបង្កើតតន្ត្រី AI"}} description={{en:"Explore six public tool experiences before opening the protected Studio workspace.",km:"ស្វែងយល់អំពីឧបករណ៍សាធារណៈចំនួនប្រាំមួយ មុនបើកកន្លែងការងារ Studio ដែលមានការការពារ។"}} /><div className="cascade-drop grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{musicTools.map((tool)=><ToolCard key={tool.en} tool={tool} />)}</div></section>
    <section className="space-y-8 pt-20"><SectionHeading eyebrow={{en:"Voice Studio",km:"ស្ទូឌីយោសំឡេង"}} title={{en:"Voice tools built around consent",km:"ឧបករណ៍សំឡេងដែលផ្ដោតលើការយល់ព្រម"}} description={{en:"RVC conversion and cloned-voice workflows remain separate capabilities and require authorization.",km:"ការបម្លែងសំឡេង RVC និងដំណើរការសំឡេងក្លូន គឺជាមុខងារផ្សេងគ្នា ហើយត្រូវការការអនុញ្ញាត។"}} /><div className="cascade-drop grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{voiceTools.map((tool)=><ToolCard key={tool.en} tool={tool} />)}</div></section>
    <section className="space-y-8 pt-20"><SectionHeading eyebrow={{en:"Audio Processing",km:"ដំណើរការអូឌីយ៉ូ"}} title={{en:"Shape every part of your sound",km:"រៀបចំគ្រប់ផ្នែកនៃសំឡេងរបស់អ្នក"}} description={{en:"Learn about practical separation, enhancement, conversion, and editing workflows.",km:"ស្វែងយល់អំពីដំណើរការបំបែក កែលម្អ បម្លែង និងកាត់តសំឡេង។"}} /><div className="cascade-drop grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{audioTools.map((tool)=><ToolCard key={tool.en} tool={tool} />)}</div></section>
    <section className="space-y-8 pt-20"><SectionHeading eyebrow={{en:"How It Works",km:"របៀបដំណើរការ"}} title={{en:"From discovery to creation",km:"ពីការស្វែងយល់ទៅការបង្កើត"}} /><div className="cascade-drop grid gap-4 md:grid-cols-3">{[{number:"01",en:"Explore MusicKH AI tools.",km:"ស្វែងយល់អំពីឧបករណ៍ MusicKH AI។"},{number:"02",en:"Open Studio and sign in.",km:"បើក Studio និងចូលគណនី។"},{number:"03",en:"Create with available AI tools.",km:"បង្កើតជាមួយឧបករណ៍ AI ដែលមាន។"}].map((step)=><div key={step.number} className="studio-panel rounded-xl p-6"><span className="text-sm font-bold text-[var(--accent-pink)]">{step.number}</span><h3 className="mt-5 text-lg font-semibold">{isKm?step.km:step.en}</h3></div>)}</div></section>
    <section className="space-y-8 pt-20"><SectionHeading eyebrow={{en:"Featured Creations",km:"ស្នាដៃពិសេស"}} title={{en:"Curated Khmer & AI showcases coming soon",km:"ស្នាដៃគំរូខ្មែរ និង AI កំពុងរៀបចំបង្ហាញឆាប់ៗនេះ"}} /><div className="studio-panel rounded-xl border-dashed p-8 text-center space-y-4"><p className="mx-auto max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">{isKm?"យើងកំពុងជ្រើសរើសស្នាដៃតន្ត្រី និងសំឡេងដែលមានការអនុញ្ញាតត្រឹមត្រូវ ដើម្បីដាក់បង្ហាញជាសាធារណៈ។ អ្នកអាចចូលទៅសាកល្បងបង្កើតស្នាដៃផ្ទាល់ខ្លួននៅក្នុង Studio បានភ្លាមៗ។":"We are curating authorized music and voice showcases for public listening. In the meantime, jump into Studio to start creating your own tracks."}</p><div><Link href={studioHomeHref} className="btn-secondary inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-5 text-xs font-semibold">{isKm?"សាកល្បងក្នុងស្ទូឌីយោ":"Try in Studio"}<ArrowRight className="h-3.5 w-3.5" /></Link></div></div></section>
    <section className="space-y-8 pt-20"><SectionHeading eyebrow={{en:"Why MusicKH AI",km:"ហេតុអ្វី MusicKH AI"}} title={{en:"A focused creative workspace",km:"កន្លែងការងារច្នៃប្រឌិតដែលផ្ដោតច្បាស់"}} /><div className="cascade-drop grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{whyItems.map((item)=>{const Icon=item.icon;return <div key={item.en} className="studio-panel rounded-xl p-5"><Icon className="h-5 w-5 text-[var(--accent-pink)]" /><h3 className="mt-5 text-base font-semibold">{isKm?item.km:item.en}</h3></div>;})}</div></section>
    <section className="space-y-8 pt-20">
      <SectionHeading eyebrow={{en:"Latest Updates",km:"ព័ត៌មានថ្មីៗ"}} title={{en:"Platform releases & studio milestones",km:"កំណែថ្មី និងវឌ្ឍនភាពស្ទូឌីយោ"}} />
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
        <div className="studio-panel rounded-xl border-dashed p-8 text-center space-y-4">
          <p className="mx-auto max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">
            {isKm
              ? "តាមដានការអាប់ដេតម៉ូដែលសំឡេង មុខងារតន្ត្រីថ្មីៗ និងការណែនាំប្រើប្រាស់នៅទីនេះ។ ស្វែងយល់បន្ថែមអំពីមុខងារដែលមានស្រាប់នៅក្នុងទំព័រឯកសារ ឬតម្លៃកញ្ចប់សេវាកម្ម។"
              : "Follow upcoming voice model releases, audio tools, and studio improvements here. Explore our current guides in the documentation hub or view transparent plans."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link href={getLocalizedPublicHref("/documentation", isKm)} className="btn-secondary inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-5 text-xs font-semibold">
              {isKm ? "មើលឯកសារណែនាំ" : "View Documentation"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            {publicPricingEnabled && (
              <Link href={getLocalizedPublicHref("/pricing", isKm)} className="btn-primary inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-5 text-xs font-semibold">
                {isKm ? "មើលតម្លៃកញ្ចប់" : "View Pricing"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      )}
    </section>
    <section className="space-y-8 pt-20"><SectionHeading eyebrow={{en:"FAQ",km:"សំណួរញឹកញាប់"}} title={{en:"Questions before you begin",km:"សំណួរមុនពេលចាប់ផ្ដើម"}} /><div className="mx-auto max-w-4xl space-y-3">{faqItems.map((item,index)=>{const isOpen=openFaqIndex===index;return <div key={item.en} className="studio-panel rounded-xl p-5"><button type="button" aria-expanded={isOpen} onClick={()=>setOpenFaqIndex(isOpen?null:index)} className="flex w-full cursor-pointer items-center justify-between gap-4 text-left font-semibold text-[var(--text-primary)]"><span>{isKm?item.km:item.en}</span><ChevronDown className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-150 ${isOpen?"rotate-180 text-[#EC168C]":""}`} /></button>{isOpen&&<p className="mt-4 border-t border-[var(--border-subtle)] pt-4 text-sm leading-7 text-[var(--text-secondary)]">{isKm?item.answer.km:item.answer.en}</p>}</div>;})}</div></section>
    <section className="mt-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-6 py-14 text-center sm:px-12"><h2 className="fluid-cta-title font-bold">{isKm?"ត្រៀមបង្កើតតន្ត្រីរបស់អ្នកហើយឬនៅ?":"Ready to create your music?"}</h2><p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[var(--text-secondary)]">{isKm?"បើក MusicKH AI Studio ដើម្បីចាប់ផ្ដើមជាមួយឧបករណ៍ដែលមានសិទ្ធិប្រើប្រាស់។":"Open MusicKH AI Studio to begin with the tools available to your account."}</p><Link href={studioHomeHref} className="btn-primary mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-7 text-sm font-semibold">{isKm?"បើកស្ទូឌីយោ":"Open Studio"}<ArrowRight className="h-4 w-4" /></Link></section>
  </main><PublicFooter /></div>;
}
