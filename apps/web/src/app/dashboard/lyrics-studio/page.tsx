"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Clock,
  Copy,
  Download,
  Globe,
  Layers,
  Loader2,
  MessageSquare,
  Music2,
  Send,
  Sparkles,
  Wand2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StudioSelect, type StudioSelectOption } from "@/components/StudioSelect";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";

const SECTION_TAGS = [
  "[Intro]",
  "[Verse 1]",
  "[Pre-Chorus]",
  "[Chorus]",
  "[Verse 2]",
  "[Bridge]",
  "[Final Chorus]",
  "[Outro]",
];

interface LyricsTemplate {
  id: string;
  labelEn: string;
  labelKm: string;
  badge: string;
  titleEn: string;
  titleKm: string;
  genre: string;
  lyricsKm: string;
  lyricsEn: string;
}

const LYRICS_TEMPLATES: LyricsTemplate[] = [
  {
    id: "khmer-pop-ballad",
    labelEn: "Khmer Pop",
    labelKm: "ប៉ុបខ្មែរ",
    badge: "92 BPM",
    titleEn: "Mekong Midnight",
    titleKm: "រាត្រីមាត់ទន្លេមេគង្គ",
    genre: "Khmer Pop",
    lyricsKm:
      "[Intro]\n(ព្យាណូ និងហ្គីតាអាគូស្ទីកទន់ភ្លន់)\n\n[Verse 1]\nរាត្រីស្ងប់ស្ងាត់មាត់ទន្លេមេគង្គ\nខ្យល់បក់ផាត់ត្រជាក់នឹកដល់រូបអូន\nពន្លឺភ្លើងទីក្រុងចាំងលើទឹកថ្លា\nដូចការចងចាំដែលមិនអាចភ្លេចបាន\n\n[Pre-Chorus]\nទោះពេលវេលាកន្លងផុតទៅឆ្ងាយ\nបេះដូងបងនៅតែរក្សាពាក្យសន្យា\n\n[Chorus]\nសំឡេងតន្ត្រីរាត្រីនេះច្រៀងជំនួសចិត្ត\nផ្ញើក្តីនឹករលឹកតាមខ្យល់ទៅជូនអូន\nមិនថាថ្ងៃស្អែកផ្លូវដើរយ៉ាងណា\nស្នេហ៍យើងនៅតែភ្លឺដូចផ្កាយលើមេឃា\n\n[Verse 2]\nមេឃរាត្រីមានផ្កាយរាប់ពាន់បញ្ចេញពន្លឺ\nដូចក្តីសង្ឃឹមដែលយើងធ្លាប់សាងរួមគ្នា\nសំណើច និងទឹកភ្នែកក្លាយជាបទភ្លេងពិរោះ\nបន្លឺឡើងក្នុងចិត្តរាល់ពេលដែលនឹកដល់អូន\n\n[Bridge]\nបើអាចបង្វិលពេលវេលាត្រឡប់ក្រោយវិញបាន\nចង់កាន់ដៃអូនម្តងទៀតក្រោមមេឃភ្លៀងធ្លាក់\n\n[Final Chorus]\nសំឡេងតន្ត្រីរាត្រីនេះច្រៀងជំនួសចិត្ត\nផ្ញើក្តីនឹករលឹកតាមខ្យល់ទៅជូនអូន\nមិនថាថ្ងៃស្អែកផ្លូវដើរយ៉ាងណា\nស្នេហ៍យើងនៅតែភ្លឺដូចផ្កាយលើមេឃា\n\n[Outro]\nរាត្រីមាត់ទន្លេ... នឹកអូនជានិច្ច...",
    lyricsEn:
      "[Intro]\n(Soft warm piano and acoustic guitar)\n\n[Verse 1]\nMidnight reflections along the Mekong shore\nCool breeze carrying memories of us before\nCity lights shimmer across the quiet tide\nEvery melody brings you back to my side\n\n[Pre-Chorus]\nEven as the seasons drift away\nMy heart still holds every word you'd say\n\n[Chorus]\nLet this midnight song carry all I feel\nEvery note glowing soft and real\nNo matter how far the morning leads\nYou are the rhythm my heart still needs\n\n[Verse 2]\nSilver moonlight painting shadows on the street\nEchoes of your laughter where our footsteps used to meet\nTurning every quiet night into a golden rhyme\nHolding onto love beyond the reach of time\n\n[Bridge]\nIf I could stop the clock and hold this single breath\nI would sing out every promise we left unsaid\n\n[Final Chorus]\nLet this midnight song carry all I feel\nEvery note glowing soft and real\nNo matter how far the morning leads\nYou are the rhythm my heart still needs\n\n[Outro]\nUnder the Phnom Penh sky... still singing for you...",
  },
  {
    id: "modern-romvong",
    labelEn: "Romvong",
    labelKm: "រាំវង់សម័យថ្មី",
    badge: "108 BPM",
    titleEn: "Phnom Penh Festival Night",
    titleKm: "រាត្រីរាំវង់ភ្នំពេញ",
    genre: "Modern Romvong",
    lyricsKm:
      "[Intro]\n(សំឡេងរនាតឯក និងស្គររាំវង់សម័យថ្មី)\n\n[Verse 1]\nរាត្រីភ្លឺច្បាស់ជួបជុំមិត្តភក្តិទាំងអស់គ្នា\nសំឡេងតន្ត្រីរាំវង់បន្លឺឡើងពេញភូមិ\nស្នាមញញឹមស្រស់ស្អាតក្រោមពន្លឺព្រះច័ន្ទ\nតោះឡើងរាំលេងឱ្យសប្បាយកុំនៅស្ងៀម\n\n[Chorus]\nរាំវង់សម័យថ្មីចង្វាក់ពិរោះរណ្តំចិត្ត\nលើកដៃរាំតាមភ្លេងយ៉ាងទន់ភ្លន់\nសប្បាយរីករាយគ្រប់គ្នាមិនប្រកាន់\nតន្ត្រីខ្មែរយើងភ្លឺចែងចាំងពេញពិភពលោក\n\n[Outro]\nតោះរាំម្តងទៀត... រាត្រីដ៏សប្បាយ!",
    lyricsEn:
      "[Intro]\n(Bright Roneat Ek plucks and modern Romvong groove)\n\n[Verse 1]\nLanterns glowing bright beneath the silver moon\nFriends gathered close to a classic Khmer tune\nHands rising gently in a circle of grace\nJoy shining warm on every smiling face\n\n[Chorus]\nDance to the rhythm of the modern Romvong beat\nGolden heritage where old and new worlds meet\nStep in harmony, let the whole night glow\nKhmer music rising everywhere we go\n\n[Outro]\nOne more circle under the stars!",
  },
  {
    id: "acoustic-sunset",
    labelEn: "Acoustic",
    labelKm: "អាគូស្ទីក",
    badge: "86 BPM",
    titleEn: "Golden Hour Coffee",
    titleKm: "កាហ្វេពេលថ្ងៃលិច",
    genre: "Acoustic Ballad",
    lyricsKm:
      "[Intro]\n(ហ្គីតាអាគូស្ទីក Fingerstyle)\n\n[Verse 1]\nកាហ្វេមួយកែវអង្គុយមើលព្រះអាទិត្យលិច\nពពកពណ៌មាសរសាត់តាមខ្យល់ល្ហៀងៗ\nគ្មានរឿងអ្វីប្រញាប់នៅពេលល្ងាចនេះ\nមានតែសំឡេងភ្លេង និងចិត្តស្ងប់សុខ\n\n[Chorus]\nពេលវេលាសាមញ្ញតែមានន័យបំផុត\nរក្សាអារម្មណ៍ល្អទុកក្នុងបទចម្រៀងនេះ\nដកដង្ហើមវែងៗញញឹមទទួលថ្ងៃថ្មី\nជីវិតស្រស់ស្អាតដូចមេឃពេលថ្ងៃលិច",
    lyricsEn:
      "[Intro]\n(Warm fingerstyle acoustic guitar)\n\n[Verse 1]\nWarm cup of coffee as the amber sun goes down\nSoft golden clouds drifting slow above the town\nNo rush to be anywhere, just breathing in the breeze\nGentle guitar chords swaying through the trees\n\n[Chorus]\nSimple little moments that stay inside the heart\nEvery sunset glow is a brand new start\nKeep the melody playing soft and slow\nPeace in the evening light we know",
  },
  {
    id: "khmer-hiphop",
    labelEn: "Hip-Hop",
    labelKm: "ហ៊ីបហបខ្មែរ",
    badge: "130 BPM",
    titleEn: "Rise From The East",
    titleKm: "ឈានឡើងពីទិសបូព៌ា",
    genre: "Khmer Hip-Hop",
    lyricsKm:
      "[Intro]\n(808 Bass ណែន + សំឡេងឃឹមបែប Trap)\n\n[Verse 1]\nដើរចេញពីសូន្យរហូតដល់ថ្ងៃនេះ\nខិតខំមិនឈប់ទោះផ្លូវលំបាកយ៉ាងណា\nសំឡេងតន្ត្រីខ្មែររួមជាមួយ Beat ទំនើប\nបង្ហាញសមត្ថភាពឱ្យពិភពលោកបានស្គាល់\n\n[Chorus]\nឈានឡើងទៅមុខគ្មានថ្ងៃថយក្រោយ\nភ្លើងក្តីស្រមៃឆេះខ្លាំងឡើងរៀងរាល់ថ្ងៃ\nពីភ្នំពេញទៅឆ្ងាយលើសពីដែនកំណត់\nនេះជាសម័យកាលថ្មីរបស់ពួកយើង",
    lyricsEn:
      "[Intro]\n(Deep 808 sub-bass + traditional khim trap melody)\n\n[Verse 1]\nStarted from the ground with a vision in my mind\nLate nights in the studio leaving doubts behind\nBlending ancient strings with a heavy modern snare\nEvery single bar letting everybody know we're here\n\n[Chorus]\nRising from the East, never backing down\nCarrying the culture and the rhythm of the town\nTurn the speakers up till the whole city shakes\nThis is our moment and the future that we make",
  },
];

export default function LyricsStudioPage() {
  const { locale, t } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";

  const [templateId, setTemplateId] = useState("khmer-pop-ballad");
  const [lyricsLang, setLyricsLang] = useState<"km" | "en">(isKm ? "km" : "en");
  const [mood, setMood] = useState("romantic");
  const [lengthMode, setLengthMode] = useState<"standard" | "extended">("extended");
  const [topicPrompt, setTopicPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [rightTab, setRightTab] = useState<"chat" | "structure">("chat");
  const [chatMessages, setChatMessages] = useState<Array<{ id: string; role: "user" | "assistant"; content: string }>>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [songTitle, setSongTitle] = useState(
    isKm ? LYRICS_TEMPLATES[0].titleKm : LYRICS_TEMPLATES[0].titleEn
  );
  const [lyrics, setLyrics] = useState(
    isKm ? LYRICS_TEMPLATES[0].lyricsKm : LYRICS_TEMPLATES[0].lyricsEn
  );
  const [intervalSec, setIntervalSec] = useState("4");

  const languageOptions: StudioSelectOption[] = [
    { value: "km", label: "ភាសាខ្មែរ (Khmer)" },
    { value: "en", label: "English" },
  ];

  const moodOptions: StudioSelectOption[] = [
    { value: "romantic", label: isKm ? "មនោសញ្ចេតនា" : "Romantic" },
    { value: "emotional", label: isKm ? "រំជួលចិត្ត" : "Emotional" },
    { value: "uplifting", label: isKm ? "សប្បាយរីករាយ" : "Uplifting" },
    { value: "chill", label: isKm ? "ស្រទន់ស្ងប់" : "Chill" },
    { value: "energetic", label: isKm ? "ខ្លាំងក្លា" : "Energetic" },
  ];

  const lrcStepOptions: StudioSelectOption[] = [
    { value: "2", label: isKm ? "២ វិនាទី / ជួរ" : "2s / line" },
    { value: "3", label: isKm ? "៣ វិនាទី / ជួរ" : "3s / line" },
    { value: "4", label: isKm ? "៤ វិនាទី / ជួរ" : "4s / line" },
    { value: "5", label: isKm ? "៥ វិនាទី / ជួរ" : "5s / line" },
    { value: "6", label: isKm ? "៦ វិនាទី / ជួរ" : "6s / line" },
  ];

  const applyTemplate = (nextId: string, langOverride?: "km" | "en") => {
    setTemplateId(nextId);
    const tpl = LYRICS_TEMPLATES.find((item) => item.id === nextId);
    if (!tpl) return;
    const useLang = langOverride || lyricsLang;
    setSongTitle(useLang === "km" ? tpl.titleKm : tpl.titleEn);
    setLyrics(useLang === "km" ? tpl.lyricsKm : tpl.lyricsEn);
  };

  const handleLanguageChange = (val: string) => {
    const lang: "km" | "en" = val === "km" ? "km" : "en";
    setLyricsLang(lang);
    applyTemplate(templateId, lang);
  };

  const handleGenerateAiLyrics = async () => {
    const activeTpl = LYRICS_TEMPLATES.find((item) => item.id === templateId);
    setGenerating(true);
    try {
      const res = await fetch("/api/studio/generate-lyrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topicPrompt.trim() || songTitle.trim(),
          title: songTitle.trim(),
          style: activeTpl?.genre || "Khmer Pop",
          mood,
          language: lyricsLang,
          length: lengthMode,
        }),
      });
      const data = (await res.json()) as { lyrics?: string; error?: string };
      if (!res.ok || !data.lyrics) {
        throw new Error(data.error || "Failed to generate lyrics");
      }
      setLyrics(data.lyrics);
      if (topicPrompt.trim() && !songTitle.trim()) {
        setSongTitle(topicPrompt.trim().slice(0, 48));
      }
      pushToast(
        isKm
          ? "បានបង្កើតទំនុកច្រៀងពេញលេញដោយ AI រួចរាល់"
          : "Generated full-length AI lyrics!",
        "success"
      );
    } catch (err: unknown) {
      pushToast(
        err instanceof Error
          ? err.message
          : isKm
            ? "មិនអាចបង្កើតទំនុកច្រៀងបានទេ"
            : "Unable to generate lyrics",
        "error"
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleSendChat = async (presetText?: string) => {
    const text = (presetText ?? chatInput).trim();
    if (!text || chatLoading) return;
    const activeTpl = LYRICS_TEMPLATES.find((item) => item.id === templateId);
    const userMsg = { id: `u-${chatMessages.length}`, role: "user" as const, content: text };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    if (!presetText) setChatInput("");
    setChatLoading(true);
    try {
      const res = await fetch("/api/studio/generate-lyrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: text,
          title: songTitle.trim(),
          style: activeTpl?.genre || "Khmer Pop",
          mood,
          language: lyricsLang,
          length: lengthMode,
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          currentLyrics: lyrics,
        }),
      });
      const data = (await res.json()) as { lyrics?: string; error?: string };
      if (!res.ok || !data.lyrics) {
        throw new Error(data.error || "Failed to get AI response");
      }
      setChatMessages((prev) => [
        ...prev,
        { id: `a-${nextHistory.length + 1}`, role: "assistant", content: data.lyrics! },
      ]);
    } catch (err: unknown) {
      pushToast(
        err instanceof Error ? err.message : isKm ? "មិនអាចឆ្លើយតបបានទេ" : "Chat failed",
        "error"
      );
    } finally {
      setChatLoading(false);
    }
  };

  const insertTag = (tag: string) => {
    setLyrics((prev) => (prev ? `${prev.trimEnd()}\n\n${tag}\n` : `${tag}\n`));
  };

  const applyLrcTimestamps = () => {
    const step = Math.max(1, Number(intervalSec) || 4);
    let sec = 0;
    const formatted = lyrics
      .split("\n")
      .map((line) => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("[")) return line;
        const m = String(Math.floor(sec / 60)).padStart(2, "0");
        const s = String(sec % 60).padStart(2, "0");
        sec += step;
        return `[${m}:${s}.00] ${trimmed}`;
      })
      .join("\n");
    setLyrics(formatted);
    pushToast(isKm ? "បានដាក់ពេល LRC រួចរាល់" : "Applied LRC timestamps.", "success");
  };

  const cleanFormatting = () => {
    const cleaned = lyrics
      .split("\n")
      .map((l) => l.trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    setLyrics(cleaned);
    pushToast(isKm ? "បានរៀបទម្រង់ទំនុកច្រៀងស្អាត" : "Lyrics formatting cleaned.", "info");
  };

  const downloadFile = (ext: "txt" | "lrc") => {
    const blob = new Blob([lyrics], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(songTitle || "musickh_lyrics").replace(/\s+/g, "_")}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyLyrics = async (forSuno = false) => {
    try {
      const textToCopy = forSuno
        ? lyrics
            .split("\n")
            .map((l) => l.replace(/^\[\d{2}:\d{2}\.\d{2}\]\s*/, ""))
            .join("\n")
            .trim()
        : lyrics;
      await navigator.clipboard.writeText(textToCopy);
      pushToast(
        forSuno
          ? isKm
            ? "បានចម្លងទំនុកច្រៀងសម្រាប់ Suno / AI Music"
            : "Copied Suno-ready lyrics!"
          : isKm
            ? "បានចម្លងទំនុកច្រៀង"
            : "Lyrics copied.",
        "success"
      );
    } catch {
      pushToast(isKm ? "មិនអាចចម្លងបានទេ" : "Unable to copy.", "error");
    }
  };

  const sendToMusicGenerator = () => {
    const activeTpl = LYRICS_TEMPLATES.find((item) => item.id === templateId);
    if (typeof window !== "undefined") {
      sessionStorage.setItem(
        "musickh_draft_lyrics",
        JSON.stringify({ title: songTitle.trim(), lyrics })
      );
      const params = new URLSearchParams();
      if (activeTpl?.genre) params.set("style", activeTpl.genre);
      window.location.href = `/ai-music-generator${params.toString() ? `?${params.toString()}` : ""}`;
    }
  };

  const stats = useMemo(() => {
    const lines = lyrics.split("\n").map((l) => l.trim()).filter(Boolean);
    const sections = lines.filter((l) => /^\[[A-Za-z0-9\s/-]+\]$/.test(l));
    const lyricLines = lines.filter(
      (l) => !/^\[[A-Za-z0-9\s/-]+\]$/.test(l) && !l.startsWith("(")
    );
    const estSeconds = lyricLines.length * (Number(intervalSec) || 4);
    const mm = Math.floor(estSeconds / 60);
    const ss = String(estSeconds % 60).padStart(2, "0");
    return {
      sections,
      lyricCount: lyricLines.length,
      estDuration: `${mm}:${ss}`,
    };
  }, [lyrics, intervalSec]);

  return (
    <AppShell>
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 lg:h-full lg:overflow-hidden">
        {/* Left: Full-Height Lyrics Editor Pane */}
        <div className="w-full lg:w-[66%] flex flex-col min-h-0 rounded-xl border border-white/[0.08] bg-[#0D1124]/85 overflow-hidden">
          {/* Fixed Header: Style Presets + Full/Standard Length */}
          <div className="shrink-0 px-4 py-2.5 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {LYRICS_TEMPLATES.map((tpl) => {
                const active = tpl.id === templateId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl.id)}
                    className={`h-7.5 rounded-lg border px-2.5 text-xs font-medium transition inline-flex items-center gap-1.5 ${
                      active
                        ? "border-[#A855F7]/60 bg-[#9333EA]/20 text-white"
                        : "border-white/[0.08] bg-[#080B1A]/70 text-[#9D97BC] hover:text-white hover:border-white/[0.16]"
                    }`}
                  >
                    <span>{isKm ? tpl.labelKm : tpl.labelEn}</span>
                    <span className="text-[10px] text-[#B8B3D1]/70">{tpl.badge}</span>
                  </button>
                );
              })}
            </div>

            <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#080B1A] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setLengthMode("standard")}
                className={`rounded-md px-2.5 py-1 transition ${
                  lengthMode === "standard"
                    ? "bg-[#9333EA] text-white"
                    : "text-[#8E88AD] hover:text-white"
                }`}
              >
                {isKm ? "ធម្មតា" : "Standard"}
              </button>
              <button
                type="button"
                onClick={() => setLengthMode("extended")}
                className={`rounded-md px-2.5 py-1 transition ${
                  lengthMode === "extended"
                    ? "bg-[#9333EA] text-white"
                    : "text-[#8E88AD] hover:text-white"
                }`}
              >
                {isKm ? "ពេញបទ (Suno)" : "Full Song"}
              </button>
            </div>
          </div>

          {/* Scrollable Editor Body */}
          <div className="flex-1 min-h-0 flex flex-col p-4 gap-3 overflow-y-auto studio-scroll">
            {/* Row 1: Song Title | Language Dropdown | Mood Dropdown */}
            <div className="grid sm:grid-cols-12 gap-3 shrink-0">
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-medium text-[#9D97BC] mb-1">
                  {isKm ? "ចំណងជើងបទចម្រៀង" : "Song Title"}
                </label>
                <input
                  type="text"
                  value={songTitle}
                  onChange={(e) => setSongTitle(e.target.value)}
                  placeholder={isKm ? "រាត្រីមាត់ទន្លេមេគង្គ..." : "Mekong Midnight..."}
                  className="w-full h-9 rounded-lg border border-white/[0.1] bg-[#080B1A] px-3 text-sm text-[#F5F3FF] placeholder:text-[#6E6891] focus:border-[#A855F7] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <StudioSelect
                  label={isKm ? "ភាសាទំនុក" : "Language"}
                  value={lyricsLang}
                  onChange={handleLanguageChange}
                  options={languageOptions}
                  triggerClassName="h-9 rounded-lg text-xs"
                  icon={<Globe className="h-3.5 w-3.5" />}
                />
              </div>
              <div className="sm:col-span-4">
                <StudioSelect
                  label={isKm ? "អារម្មណ៍បទ" : "Mood"}
                  value={mood}
                  onChange={setMood}
                  options={moodOptions}
                  triggerClassName="h-9 rounded-lg text-xs"
                  icon={<Music2 className="h-3.5 w-3.5" />}
                />
              </div>
            </div>

            {/* Row 2: AI Topic Generator Bar */}
            <div className="flex flex-col sm:flex-row gap-2 shrink-0">
              <input
                type="text"
                value={topicPrompt}
                onChange={(e) => setTopicPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !generating) {
                    e.preventDefault();
                    void handleGenerateAiLyrics();
                  }
                }}
                placeholder={
                  lyricsLang === "km"
                    ? "សរសេរគំនិត ឬសាច់រឿងបទចម្រៀង (ឧ. ស្នេហាក្រោមភ្លៀងនៅភ្នំពេញ)..."
                    : "Describe your song idea or story to generate full Suno-ready lyrics..."
                }
                className="flex-1 h-9 rounded-lg border border-[#A855F7]/25 bg-[#080B1A] px-3 text-xs text-[#F5F3FF] placeholder:text-[#6E6891] focus:border-[#A855F7] focus:outline-none"
              />
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerateAiLyrics()}
                className="h-9 shrink-0 rounded-lg bg-[#9333EA] hover:bg-[#7E22CE] px-3.5 text-xs font-semibold text-white transition disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              >
                {generating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5" />
                )}
                <span>
                  {generating
                    ? isKm
                      ? "កំពុងនិពន្ធ..."
                      : "Writing..."
                    : isKm
                      ? "បង្កើតទំនុកដោយ AI"
                      : "Generate AI Lyrics"}
                </span>
              </button>
            </div>

            {/* Section Tags */}
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {SECTION_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => insertTag(tag)}
                  className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] font-medium text-[#D8B4FE] hover:border-[#A855F7]/50 hover:bg-[#9333EA]/15 transition"
                >
                  + {tag}
                </button>
              ))}
            </div>

            <textarea
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
              placeholder={isKm ? "សរសេរទំនុកច្រៀងនៅទីនេះ..." : "Write your lyrics here..."}
              className="flex-1 min-h-[220px] w-full rounded-lg border border-white/[0.08] bg-[#080B1A] p-3.5 text-sm text-[#F5F3FF] leading-relaxed focus:border-[#A855F7] focus:outline-none resize-none studio-scroll"
            />
          </div>

          {/* Fixed Slim Footer Toolbar */}
          <div className="shrink-0 px-4 py-2.5 border-t border-white/[0.06] bg-[#0A0E1F]/90 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={cleanFormatting}
                className="h-8 rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 text-xs font-medium text-[#E2DCF7] hover:border-[#A855F7]/45 transition"
              >
                {isKm ? "រៀបស្អាត" : "Clean"}
              </button>
              <div className="w-32">
                <StudioSelect
                  value={intervalSec}
                  ariaLabel="LRC Timing Step"
                  onChange={setIntervalSec}
                  options={lrcStepOptions}
                  triggerClassName="h-8 rounded-lg text-xs"
                  icon={<Clock className="h-3 w-3" />}
                />
              </div>
              <button
                type="button"
                onClick={applyLrcTimestamps}
                className="h-8 rounded-lg border border-[#A855F7]/30 bg-[#9333EA]/12 px-2.5 text-xs font-medium text-[#E9D5FF] hover:bg-[#9333EA]/22 transition"
              >
                {isKm ? "ដាក់ពេល LRC" : "Auto LRC"}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void copyLyrics(false)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 text-xs font-medium text-[#E2DCF7] hover:border-[#A855F7]/45 transition"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{t("common.copy")}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadFile("txt")}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 text-xs font-medium text-[#E2DCF7] hover:border-[#A855F7]/45 transition"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.TXT</span>
              </button>
              <button
                type="button"
                onClick={() => downloadFile("lrc")}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#A855F7]/35 bg-[#9333EA]/15 px-2.5 text-xs font-semibold text-[#E9D5FF] hover:bg-[#9333EA]/25 transition"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.LRC</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: AI Lyrics Chatbot & Song Structure */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col rounded-xl border border-white/[0.08] bg-[#0D1124]/85 overflow-hidden">
          <div className="shrink-0 px-3 py-2.5 border-b border-white/[0.06] flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#080B1A] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setRightTab("chat")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                  rightTab === "chat"
                    ? "bg-[#9333EA] text-white"
                    : "text-[#8E88AD] hover:text-white"
                }`}
              >
                <MessageSquare className="h-3 w-3" />
                <span>{isKm ? "AI ជជែកនិពន្ធ" : "AI Chat"}</span>
              </button>
              <button
                type="button"
                onClick={() => setRightTab("structure")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                  rightTab === "structure"
                    ? "bg-[#9333EA] text-white"
                    : "text-[#8E88AD] hover:text-white"
                }`}
              >
                <Layers className="h-3 w-3" />
                <span>{isKm ? "រចនាសម្ព័ន្ធ" : "Structure"}</span>
              </button>
            </div>
            <span className="rounded-md bg-[#10B981]/12 border border-[#10B981]/25 px-2 py-0.5 text-[11px] font-medium text-[#6EE7B7] tabular-nums">
              ~{stats.estDuration}
            </span>
          </div>

          {rightTab === "chat" ? (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-3 space-y-3">
                {chatMessages.length === 0 ? (
                  <div className="rounded-xl border border-white/[0.06] bg-[#080B1A]/75 p-3.5 space-y-2.5">
                    <div className="text-xs font-semibold text-[#E9D5FF] flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-[#A855F7]" />
                      <span>
                        {isKm ? "ជជែកជាមួយ AI ដើម្បីនិពន្ធ និងកែទំនុកច្រៀង" : "Chat with AI to write & refine lyrics"}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9D97BC] leading-relaxed">
                      {isKm
                        ? "សួរ AI ឱ្យជួយសរសេរទំនុកថ្មី កែ Chorus ឬបន្ថែមវគ្គថ្មីៗ រួចចុចដាក់ចូល Editor។"
                        : "Ask AI to write new lyrics, rewrite a chorus, or add a verse, then apply it straight to the editor."}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(lyricsLang === "km"
                        ? [
                            "សរសេរបទកំសត់អំពីស្នេហាក្រោមភ្លៀង",
                            "កែ Chorus ឱ្យកាន់តែពិរោះ និងមានអារម្មណ៍",
                            "បន្ថែមវគ្គ Rap ១ វគ្គចូលបទនេះ",
                          ]
                        : [
                            "Write a heartfelt Khmer Pop chorus",
                            "Make the chorus catchier and more emotional",
                            "Add a smooth rap bridge to these lyrics",
                          ]
                      ).map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => void handleSendChat(chip)}
                          className="text-left rounded-lg border border-[#A855F7]/25 bg-[#9333EA]/10 hover:bg-[#9333EA]/20 px-2.5 py-1.5 text-[11px] text-[#E9D5FF] transition"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  chatMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[92%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                          msg.role === "user"
                            ? "bg-[#9333EA] text-white"
                            : "border border-white/[0.08] bg-[#080B1A]/90 text-[#E2DCF7]"
                        }`}
                      >
                        {msg.content}
                      </div>
                      {msg.role === "assistant" && (
                        <button
                          type="button"
                          onClick={() => {
                            setLyrics(msg.content);
                            pushToast(
                              isKm ? "បានដាក់ទំនុកចូល Editor រួចរាល់" : "Applied lyrics to editor!",
                              "success"
                            );
                          }}
                          className="mt-1 inline-flex items-center gap-1 rounded-md border border-[#A855F7]/35 bg-[#9333EA]/15 hover:bg-[#9333EA]/25 px-2 py-0.5 text-[10px] font-semibold text-[#E9D5FF] transition"
                        >
                          <Wand2 className="h-2.5 w-2.5" />
                          <span>{isKm ? "ដាក់ចូល Editor" : "Apply to Editor"}</span>
                        </button>
                      )}
                    </div>
                  ))
                )}
                {chatLoading && (
                  <div className="flex items-center gap-2 text-xs text-[#9D97BC] px-1">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#A855F7]" />
                    <span>{isKm ? "AI កំពុងគិត..." : "AI is thinking..."}</span>
                  </div>
                )}
              </div>

              <div className="shrink-0 p-2.5 border-t border-white/[0.06] bg-[#080B1A]/80 flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendChat();
                    }
                  }}
                  placeholder={isKm ? "សរសេរសំណើទៅ AI..." : "Ask AI to write or edit lyrics..."}
                  className="flex-1 h-8.5 rounded-lg border border-white/[0.1] bg-[#0D1124] px-3 text-xs text-[#F5F3FF] placeholder:text-[#6E6891] focus:border-[#A855F7] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={chatLoading || !chatInput.trim()}
                  onClick={() => void handleSendChat()}
                  className="h-8.5 w-8.5 shrink-0 rounded-lg bg-[#9333EA] hover:bg-[#7E22CE] text-white inline-flex items-center justify-center transition disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-white/[0.06] bg-[#080B1A]/75 p-3">
                  <div className="text-[11px] text-[#8E88AD]">{isKm ? "ផ្នែកសរុប" : "Sections"}</div>
                  <div className="text-lg font-bold text-[#F5F3FF] tabular-nums mt-0.5">
                    {stats.sections.length}
                  </div>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-[#080B1A]/75 p-3">
                  <div className="text-[11px] text-[#8E88AD]">{isKm ? "ជួរទំនុក" : "Lines"}</div>
                  <div className="text-lg font-bold text-[#F5F3FF] tabular-nums mt-0.5">
                    {stats.lyricCount}
                  </div>
                </div>
              </div>

              {stats.sections.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-[#8E88AD]">
                    {isKm ? "លំដាប់ផ្នែក" : "Section Flow"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {stats.sections.map((sec, idx) => (
                      <span
                        key={`${sec}-${idx}`}
                        className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-[#D8B4FE]"
                      >
                        {sec}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="shrink-0 p-4 border-t border-white/[0.06] bg-[#0A0E1F]/90 space-y-2">
            <button
              type="button"
              onClick={() => void copyLyrics(true)}
              className="w-full h-9 rounded-lg border border-[#A855F7]/35 bg-[#9333EA]/12 hover:bg-[#9333EA]/22 text-xs font-semibold text-[#E9D5FF] flex items-center justify-center gap-1.5 transition"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{isKm ? "ចម្លងសម្រាប់ Suno" : "Copy for Suno"}</span>
            </button>
            <button
              type="button"
              onClick={sendToMusicGenerator}
              className="w-full h-9.5 rounded-lg btn-primary text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isKm ? "បង្កើតបទពីទំនុកនេះ" : "Create Song From Lyrics"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
