"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Disc3,
  FileText,
  Mic2,
  Music2,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useStudioHref } from "@/lib/use-site-urls";
import { useI18n } from "@/i18n/I18nProvider";

export type CreateToolSlug =
  | "ai-music-generator"
  | "lyrics-generator"
  | "instrumental-generator"
  | "song-extension"
  | "music-remix"
  | "music-cover-generator";

interface CreateToolSpec {
  slug: CreateToolSlug;
  studioPath: string;
  icon: typeof Sparkles;
  badgeKm: string;
  badgeEn: string;
  titleKm: string;
  titleEn: string;
  descKm: string;
  descEn: string;
  showConsentBanner?: boolean;
  specs: Array<{ labelKm: string; labelEn: string; valueKm: string; valueEn: string }>;
  steps: Array<{ titleKm: string; titleEn: string; descKm: string; descEn: string }>;
  useCases: Array<{ titleKm: string; titleEn: string; descKm: string; descEn: string }>;
  faqs: Array<{ qKm: string; qEn: string; aKm: string; aEn: string }>;
}

const CREATE_TOOLS: Record<CreateToolSlug, CreateToolSpec> = {
  "ai-music-generator": {
    slug: "ai-music-generator",
    studioPath: "/create",
    icon: Sparkles,
    badgeKm: "បង្កើតតន្ត្រី · AI Music Generator",
    badgeEn: "Create · AI Music Generator",
    titleKm: "បង្កើតបទចម្រៀងពេញលេញដោយ AI ពីគំនិត និងទំនុកច្រៀង",
    titleEn: "Generate Complete Songs from Prompts & Lyrics",
    descKm:
      "បង្កើតបទចម្រៀងថ្មីទាំងស្រុងជាមួយសំឡេងច្រៀង និងភ្លេងស្ទូឌីយោ ដោយគ្រាន់តែសរសេរការពណ៌នាស្ទីលភ្លេង ឬដាក់ទំនុកច្រៀងខ្មែរ និងអង់គ្លេសរបស់អ្នក។",
    descEn:
      "Compose full studio-ready songs with vocals and instrumentation simply by describing your genre, mood, or pasting your own Khmer and English lyrics.",
    specs: [
      { labelKm: "ទម្រង់បង្កើត", labelEn: "Creation Modes", valueKm: "Simple & Custom Mode", valueEn: "Simple & Custom Mode" },
      { labelKm: "រយៈពេលបទ", labelEn: "Track Duration", valueKm: "15s ដល់ 180s+ ស្ទូឌីយោ", valueEn: "15s to 180s+ Studio" },
      { labelKm: "គុណភាពអូឌីយ៉ូ", labelEn: "Audio Output", valueKm: "WAV / MP3 កម្រិតខ្ពស់", valueEn: "High-Fidelity WAV / MP3" },
    ],
    steps: [
      {
        titleKm: "១. ជ្រើសស្ទីលភ្លេង ឬបញ្ចូលទំនុកច្រៀង",
        titleEn: "1. Describe Style or Paste Lyrics",
        descKm: "ប្រើ Simple Mode ដើម្បីពណ៌នាអារម្មណ៍បទ ឬ Custom Mode ដើម្បីដាក់ [Verse] និង [Chorus] ផ្ទាល់ខ្លួន។",
        descEn: "Use Simple Mode for quick mood prompts or Custom Mode to structure your own [Verse] and [Chorus] lyrics.",
      },
      {
        titleKm: "២. កំណត់ចង្វាក់ BPM និងរយៈពេល",
        titleEn: "2. Tune BPM & Duration",
        descKm: "កែតម្រូវល្បឿនភ្លេង (BPM) ប្រភេទតន្ត្រី និងជ្រើសថតរក្សាទុកក្នុង Project Folder របស់អ្នក។",
        descEn: "Dial in tempo (BPM), genre tags, and target length inside your Studio project workspace.",
      },
      {
        titleKm: "៣. ស្តាប់ កែសម្រួល និងទាញយក",
        titleEn: "3. Preview, Refine & Export",
        descKm: "ស្តាប់លទ្ធផលក្នុង Music Library ហើយអាចបំបែក Stems ឬទាញយក WAV/MP3 ភ្លាមៗ។",
        descEn: "Audition your generated track in Music Library, split stems, or download WAV/MP3 immediately.",
      },
    ],
    useCases: [
      {
        titleKm: "ផលិត Demo បទចម្រៀងដើម",
        titleEn: "Original Songwriter Demos",
        descKm: "សាកល្បងសំនៀង និងបទភ្លេងថ្មីៗយ៉ាងរហ័សមុនចូលថតសំឡេងពិត។",
        descEn: "Turn rough lyric ideas into full musical demos in minutes before studio recording.",
      },
      {
        titleKm: "ភ្លេងសម្រាប់មាតិកា YouTube & TikTok",
        titleEn: "Creator & Video Soundtracks",
        descKm: "បង្កើតបទភ្លេងផ្ទាល់ខ្លួនសម្រាប់វីដេអូ ផ្សាយពាណិជ្ជកម្ម និង Podcast។",
        descEn: "Produce custom-tailored music beds and theme songs for videos and podcasts.",
      },
      {
        titleKm: "បទចម្រៀងខ្មែរសម័យថ្មី & បុរាណ",
        titleEn: "Khmer Fusion & Pop Styles",
        descKm: "លាយបញ្ចូលស្ទីលភ្លេងខ្មែរដូចជា រាំវង់ កន្ទ្រឹម ជាមួយប៉ុប ឬ R&B សម័យថ្មី។",
        descEn: "Blend traditional Cambodian rhythms with modern Pop, Lo-fi, Ballad, or Electronic beats.",
      },
      {
        titleKm: "បន្តទៅឧបករណ៍ Studio ផ្សេងទៀត",
        titleEn: "Seamless Studio Pipeline",
        descKm: "បញ្ជូនបទដែលបង្កើតរួចទៅ Vocal Separation ឬ Audio Enhancer ក្នុងគណនីតែមួយ។",
        descEn: "Send generated songs straight to Stem Separation, Remix, or Audio Trimmer in Studio.",
      },
    ],
    faqs: [
      {
        qKm: "តើខ្ញុំអាចប្រើទំនុកច្រៀងភាសាខ្មែរក្នុង AI Music Generator បានទេ?",
        qEn: "Can I use Khmer lyrics in the AI Music Generator?",
        aKm: "បាន។ អ្នកអាចសរសេរទំនុកច្រៀងភាសាខ្មែរ ឬអង់គ្លេសជាមួយ Tag [Intro], [Verse], [Chorus] នៅក្នុង Custom Mode នៃ Studio។",
        aEn: "Yes. You can enter Khmer or English lyrics with structural tags like [Intro], [Verse], and [Chorus] in Studio Custom Mode.",
      },
      {
        qKm: "បើការបង្កើតបទបរាជ័យ តើក្រេឌីតត្រូវកាត់បាត់ទេ?",
        qEn: "Are credits deducted if a generation job fails?",
        aKm: "ទេ។ ប្រសិនបើការងារ AI បរាជ័យ ប្រព័ន្ធនឹងបង្វិលក្រេឌីតចូលគណនីរបស់អ្នកវិញដោយស្វ័យប្រវត្តិ។",
        aEn: "No. Failed or cancelled generation jobs automatically refund credits back to your Studio balance.",
      },
    ],
  },
  "lyrics-generator": {
    slug: "lyrics-generator",
    studioPath: "/dashboard/lyrics-studio",
    icon: FileText,
    badgeKm: "បង្កើតតន្ត្រី · Lyrics Generator",
    badgeEn: "Create · Lyrics Generator",
    titleKm: "រៀបចំ និងសរសេរទំនុកច្រៀងប្រកបដោយរចនាសម្ព័ន្ធ",
    titleEn: "Craft Structured Song Lyrics Ready for AI Music",
    descKm:
      "បង្កើត និងកែសម្រួលទំនុកច្រៀងតាមផ្នែក [Intro], [Verse], [Pre-Chorus], [Chorus] និង [Bridge] ជាភាសាខ្មែរ ឬអង់គ្លេស ដើម្បីបញ្ជូនផ្ទាល់ទៅកាន់ Music Creator។",
    descEn:
      "Draft, organize, and refine song lyrics with clean [Intro], [Verse], [Chorus], and [Bridge] formatting built specifically for AI music synthesis.",
    specs: [
      { labelKm: "ភាសាគាំទ្រ", labelEn: "Languages", valueKm: "ខ្មែរ & អង់គ្លេស", valueEn: "Khmer & English" },
      { labelKm: "រចនាសម្ព័ន្ធ Tag", labelEn: "Structure Tags", valueKm: "[Verse] [Chorus] [Bridge]", valueEn: "[Verse] [Chorus] [Bridge]" },
      { labelKm: "ការតភ្ជាប់ Studio", labelEn: "Studio Sync", valueKm: "ផ្ញើផ្ទាល់ទៅ Create Music", valueEn: "One-Click to Create Music" },
    ],
    steps: [
      {
        titleKm: "១. កំណត់ប្រធានបទ និងអារម្មណ៍បទ",
        titleEn: "1. Set Theme & Emotional Tone",
        descKm: "ជ្រើសរើសប្រធានបទស្នេហា ជីវិត ការលើកទឹកចិត្ត ឬពិធីបុណ្យ ព្រមទាំងស្ទីលភ្លេងដែលចង់បាន។",
        descEn: "Specify your song topic, emotional mood, and target genre such as Ballad, Pop, or Rap.",
      },
      {
        titleKm: "២. រៀបចំផ្នែកបទចម្រៀង",
        titleEn: "2. Organize Song Sections",
        descKm: "កែសម្រួលឃ្លោងឃ្លា ចង្វាក់ចុងជួន និងដាក់ Tag [Verse], [Chorus], [Outro] ឱ្យច្បាស់លាស់។",
        descEn: "Refine rhyme schemes and pacing across [Verse], [Pre-Chorus], [Chorus], and [Outro] blocks.",
      },
      {
        titleKm: "៣. បញ្ជូនទៅបង្កើតតន្ត្រី AI",
        titleEn: "3. Send to AI Music Creator",
        descKm: "យកទំនុកច្រៀងដែលរួចរាល់ទៅដាក់ក្នុង AI Music Generator ដើម្បីផលិតជាបទចម្រៀងពិតភ្លាមៗ។",
        descEn: "Transfer your finished lyrics directly into Studio's AI Music Generator to hear them sung.",
      },
    ],
    useCases: [
      {
        titleKm: "អ្នកនិពន្ធទំនុកច្រៀងថ្មីថ្មោង",
        titleEn: "Overcoming Writer's Block",
        descKm: "ទទួលបានគំនិតឃ្លោងឃ្លា និងទម្រង់បទស្តង់ដារដើម្បីបន្តនិពន្ធឱ្យលឿនជាងមុន។",
        descEn: "Spark fresh lyric concepts, hooks, and chorus structures when starting from a blank page.",
      },
      {
        titleKm: "ការនិពន្ធបទចម្រៀងខ្មែរ",
        titleEn: "Khmer Songwriting Workflow",
        descKm: "រៀបចំអត្ថបទទំនុកច្រៀងខ្មែរឱ្យត្រូវតាមខ្នាតចង្វាក់ភ្លេងមុនពេលបង្កើតសំឡេង AI។",
        descEn: "Format Khmer verses cleanly with syllable awareness for smoother AI vocal phrasing.",
      },
      {
        titleKm: "ការរៀបចំ Prompt ស្ដង់ដារ",
        titleEn: "Consistent Tag Formatting",
        descKm: "ជួយឱ្យម៉ាស៊ីន AI ស្គាល់ច្បាស់ថាផ្នែកណាជា Verse ស្ងាត់ ឬ Chorus ផ្ទុះអារម្មណ៍។",
        descEn: "Ensure AI music models clearly distinguish quiet verses from high-energy choruses.",
      },
      {
        titleKm: "រក្សាទុក និងកែសម្រួលឡើងវិញ",
        titleEn: "Iterative Lyric Drafting",
        descKm: "កែប្រែពាក្យពេចន៍ម្ដងហើយម្ដងទៀតដើម្បីប្រៀបធៀបលទ្ធផលបទចម្រៀងក្នុង Studio។",
        descEn: "Iterate on alternate verses and bridges while keeping your project organized.",
      },
    ],
    faqs: [
      {
        qKm: "ហេតុអ្វីគួរប្រើ Tag ដូចជា [Verse] និង [Chorus]?",
        qEn: "Why should I include tags like [Verse] and [Chorus]?",
        aKm: "Tag ទាំងនេះជួយឱ្យ AI ដឹងពីការផ្លាស់ប្តូរចង្វាក់ និងកម្រិតថាមពលភ្លេងនៅក្នុងផ្នែកនីមួយៗនៃបទចម្រៀង។",
        aEn: "Section tags guide the music model on when to build tension, drop into a chorus, or wind down an outro.",
      },
      {
        qKm: "តើខ្ញុំអាចកែទំនុកច្រៀងដោយខ្លួនឯងមុនបង្កើតភ្លេងបានទេ?",
        qEn: "Can I edit the generated lyrics before creating audio?",
        aKm: "បាន 100%។ អ្នកអាចកែពាក្យ បន្ថែមឃ្លា ឬប្តូររចនាសម្ព័ន្ធទាំងស្រុងមុនចុចបង្កើតតន្ត្រី។",
        aEn: "Yes, 100%. You can freely edit every line and section before generating any audio.",
      },
    ],
  },
  "instrumental-generator": {
    slug: "instrumental-generator",
    studioPath: "/create",
    icon: Disc3,
    badgeKm: "បង្កើតតន្ត្រី · Instrumental Generator",
    badgeEn: "Create · Instrumental Generator",
    titleKm: "បង្កើតភ្លេងសុទ្ធឥតសំឡេងច្រៀងកម្រិតស្ទូឌីយោ",
    titleEn: "Create Studio-Quality Instrumental Tracks & Beats",
    descKm:
      "ផលិតភ្លេងសុទ្ធគ្មានសំឡេងច្រៀងសម្រាប់ច្រៀងផ្ទាល់ វីដេអូ YouTube ភាពយន្តខ្លី ហ្គេម ឬភ្លេងរងចាំ ដោយប្រើមុខងារ Instrumental Only ក្នុង Studio។",
    descEn:
      "Generate pure vocal-free instrumentals, backing beats, and cinematic soundscapes for live singing, YouTube videos, films, and podcasts.",
    specs: [
      { labelKm: "របៀបដំណើរការ", labelEn: "Studio Mode", valueKm: "Instrumental Only Toggle", valueEn: "Instrumental Only Toggle" },
      { labelKm: "ការកំណត់ចង្វាក់", labelEn: "Tempo Range", valueKm: "40 – 220 BPM", valueEn: "40 – 220 BPM" },
      { labelKm: "ឧបករណ៍ភ្លេង", labelEn: "Instruments", valueKm: "ខ្មែរ & សកលចម្រុះ", valueEn: "Khmer & Modern Instruments" },
    ],
    steps: [
      {
        titleKm: "១. បើកមុខងារ Instrumental Only",
        titleEn: "1. Enable Instrumental Only",
        descKm: "នៅក្នុងទំព័រ Create នៃ Studio សូមបើកកុងតាក់ Instrumental Only ដើម្បីបិទសំឡេងច្រៀងទាំងស្រុង។",
        descEn: "Toggle Instrumental Only on inside Studio's Create workspace so no vocals are synthesized.",
      },
      {
        titleKm: "២. ពណ៌នាឧបករណ៍ភ្លេង និងស្ទីល",
        titleEn: "2. Specify Instruments & Groove",
        descKm: "បញ្ជាក់ឈ្មោះឧបករណ៍ភ្លេងដែលចង់បាន ដូចជា ព្យាណូ ហ្គីតា រនាតឯក ស្គរ Lo-fi ឬ Synth។",
        descEn: "List desired instruments such as acoustic guitar, grand piano, Roneat Ek, lo-fi drums, or analog synths.",
      },
      {
        titleKm: "៣. បង្កើត និងទាញយកភ្លេងសុទ្ធ",
        titleEn: "3. Generate & Export Backing Track",
        descKm: "ទទួលបានភ្លេងសុទ្ធស្អាត រួចអាចយកទៅច្រៀងថតបន្ថែម ឬដាក់ក្នុងវីដេអូភ្លាមៗ។",
        descEn: "Download your clean instrumental track ready for vocal recording or video editing.",
      },
    ],
    useCases: [
      {
        titleKm: "ភ្លេង Backing Track សម្រាប់អ្នកចម្រៀង",
        titleEn: "Backing Tracks for Singers",
        descKm: "បង្កើតភ្លេងថ្មីដើម្បីហាត់ច្រៀង ថត Cover ឬឡើងសម្ដែងផ្ទាល់។",
        descEn: "Generate custom beats and acoustic arrangements to record your own vocals over.",
      },
      {
        titleKm: "ភ្លេងផ្ទៃខាងក្រោយសម្រាប់ YouTube & Vlog",
        titleEn: "Background Music for Creators",
        descKm: "ផលិតភ្លេង Lo-fi, Chill ឬ Upbeat ដែលគ្មានសំឡេងច្រៀងរំខានសំឡេងនិយាយ។",
        descEn: "Craft unobtrusive Lo-fi, Ambient, or Corporate beds that sit cleanly under voiceovers.",
      },
      {
        titleKm: "ភ្លេងសុទ្ធរចនាបទខ្មែរ",
        titleEn: "Traditional & Modern Khmer Instrumentals",
        descKm: "បង្កើតបទភ្លេងដែលផ្ដោតលើរនាត ទ្រ ខ្លុយ ឬលាយជាមួយស្គរសម័យ។",
        descEn: "Compose atmospheric tracks highlighting Cambodian melodic phrasing and percussion.",
      },
      {
        titleKm: "កាត់ត និងបំបែក Stems បន្ត",
        titleEn: "Stem-Ready Production",
        descKm: "អាចយកភ្លេងសុទ្ធទៅបំបែកជា Drums, Bass និង Melody ដើម្បី Mix បន្ថែមក្នុង DAW។",
        descEn: "Split any generated instrumental into Drums, Bass, and Other stems for further mixing.",
      },
    ],
    faqs: [
      {
        qKm: "តើភ្លេងដែលបង្កើតដោយ Instrumental Only មានសំឡេងច្រៀងលាយទេ?",
        qEn: "Will Instrumental Only tracks contain any vocals?",
        aKm: "ទេ។ មុខងារ Instrumental Only ត្រូវបានកំណត់ឱ្យផលិតតែសំឡេងភ្លេងសុទ្ធប៉ុណ្ណោះ ដោយគ្មានសំឡេងច្រៀង។",
        aEn: "No. Enabling Instrumental Only instructs the synthesis engine to produce purely instrumental audio.",
      },
      {
        qKm: "តើខ្ញុំអាចកំណត់រយៈពេលភ្លេងបានប៉ុន្មានវិនាទី?",
        qEn: "How long can an instrumental track be?",
        aKm: "អ្នកអាចកំណត់រយៈពេលចាប់ពី 15 វិនាទី រហូតដល់ 180 វិនាទី+ តាមតម្រូវការគម្រោង។",
        aEn: "You can customize track length from 15 seconds up to 180+ seconds depending on your project needs.",
      },
    ],
  },
  "song-extension": {
    slug: "song-extension",
    studioPath: "/create",
    icon: Music2,
    badgeKm: "បង្កើតតន្ត្រី · Song Extension",
    badgeEn: "Create · Song Extension",
    titleKm: "ពង្រីក និងបន្តបទចម្រៀងឱ្យកាន់តែវែង និងពេញលេញ",
    titleEn: "Extend Short Musical Ideas into Full-Length Songs",
    descKm:
      "បន្តគំនិតភ្លេងខ្លីៗ ឬបន្ថែមវគ្គ Verse, Chorus, Bridge និង Outro ថ្មី ដោយរក្សាចង្វាក់ BPM និងអារម្មណ៍ដើមនៃបទចម្រៀងឱ្យស៊ីសង្វាក់គ្នា។",
    descEn:
      "Seamlessly continue a musical motif or add new Verse, Chorus, Bridge, and Outro sections while keeping tempo, key, and sonic character aligned.",
    specs: [
      { labelKm: "ភាពស៊ីសង្វាក់គ្នា", labelEn: "Continuity", valueKm: "រក្សា BPM & ស្ទីលដើម", valueEn: "Preserves Tempo & Style" },
      { labelKm: "ការបន្ថែមផ្នែក", labelEn: "Section Growth", valueKm: "Verse · Bridge · Outro", valueEn: "Verse · Bridge · Outro" },
      { labelKm: "ឧបករណ៍បន្ថែម", labelEn: "Post-Editing", valueKm: "Music Editor & Trimmer", valueEn: "Music Editor & Trimmer" },
    ],
    steps: [
      {
        titleKm: "១. ជ្រើសបទដើម ឬគំនិតភ្លេងក្នុង Studio",
        titleEn: "1. Select Your Base Track or Prompt",
        descKm: "បើកបទដែលអ្នកបានបង្កើតក្នុង Music Library ឬកំណត់ Prompt ស្ទីលភ្លេងដើមក្នុង Create Studio។",
        descEn: "Pick an existing creation from your Music Library or carry over its style prompt in Create Studio.",
      },
      {
        titleKm: "២. បន្ថែមទំនុកច្រៀង ឬផ្នែកថ្មី",
        titleEn: "2. Add New Lyrics or Section Tags",
        descKm: "បញ្ចូលផ្នែកបន្ទាប់ដូចជា [Verse 2], [Bridge] ឬ [Final Chorus] និងកំណត់រយៈពេលដែលចង់ពង្រីក។",
        descEn: "Specify the next section—such as [Verse 2], [Bridge], or [Outro]—and set the extended duration.",
      },
      {
        titleKm: "៣. តភ្ជាប់ និងកាត់តឱ្យរលូន",
        titleEn: "3. Audition & Fine-Tune Transitions",
        descKm: "ស្តាប់លទ្ធផល និងប្រើ Audio Trimmer ក្នុង Studio ដើម្បីកាត់តចំណុចចាប់ផ្ដើម ឬបញ្ចប់ឱ្យឥតខ្ចោះ។",
        descEn: "Review the extended arrangement and use Studio's Audio Trimmer for clean fade-outs and timing.",
      },
    ],
    useCases: [
      {
        titleKm: "បំប្លែង Clip 30 វិនាទី ទៅជាបទពេញ",
        titleEn: "Turn 30s Hooks into Full Songs",
        descKm: "ពេលអ្នកពេញចិត្ត Hook ខ្លីមួយ អាចបន្តបង្កើត Verse និង Outro ឱ្យគ្រប់ ២–៣ នាទី។",
        descEn: "Expand a promising 30-second musical hook into a complete multi-minute track.",
      },
      {
        titleKm: "បន្ថែម Solo ឧបករណ៍ភ្លេង ឬ Bridge",
        titleEn: "Add Instrumental Solos & Bridges",
        descKm: "បន្ថែមចន្លោះភ្លេង Solo ហ្គីតា ព្យាណូ ឬ Bridge ដើម្បីឱ្យបទមានអារម្មណ៍ប្រែប្រួលល្អ។",
        descEn: "Introduce dynamic breaks, guitar solos, or dramatic bridges before the final chorus.",
      },
      {
        titleKm: "ពង្រីកភ្លេងសម្រាប់វីដេអូវែង",
        titleEn: "Longer Video & Podcast Beds",
        descKm: "បង្កើតភ្លេងដែលមានរយៈពេលវែងជាងមុនសម្រាប់ដាក់ក្រោមវីដេអូ ឬកម្មវិធីផ្សាយ។",
        descEn: "Produce longer continuous background music for documentaries, streams, and podcasts.",
      },
      {
        titleKm: "រៀបចំ Outro បញ្ចប់បទយ៉ាងស្រទន់",
        titleEn: "Clean Musical Endings",
        descKm: "ជំនួសការកាត់ផ្តាច់ភ្លេងភ្លាមៗ ដោយបង្កើតផ្នែក [Outro] បញ្ចប់ដោយធម្មជាតិ។",
        descEn: "Replace abrupt endings with natural [Outro] cadences and smooth instrumental fade-outs.",
      },
    ],
    faqs: [
      {
        qKm: "តើការបន្តបទចម្រៀងអាចរក្សាចង្វាក់ដើមបានដែរឬទេ?",
        qEn: "Does extending a song keep the original tempo and vibe?",
        aKm: "បាន។ ដោយប្រើ Prompt ស្ទីលភ្លេង BPM និង Seed ឬបទដើមជាគោល លទ្ធផលបន្ទាប់នឹងរក្សាអារម្មណ៍ស៊ីសង្វាក់គ្នា។",
        aEn: "Yes. Keeping the original style tags, BPM, and reference prompt ensures consistent groove and tone.",
      },
    ],
  },
  "music-remix": {
    slug: "music-remix",
    studioPath: "/create",
    icon: Wand2,
    badgeKm: "បង្កើតតន្ត្រី · Music Remix",
    badgeEn: "Create · Music Remix",
    titleKm: "កែច្នៃបទចម្រៀង និងទំនុកច្រៀងទៅជាស្ទីលភ្លេងថ្មី",
    titleEn: "Reimagine Songs & Lyrics in Fresh Musical Styles",
    descKm:
      "ប្តូរអារម្មណ៍បទចម្រៀងពី Ballad ទៅជា EDM, Lo-fi, Acoustic ឬកន្ទ្រឹមសម័យថ្មី ដោយបំបែក Stems និងរៀបចំភ្លេងឡើងវិញក្នុង MusicKH AI Studio។",
    descEn:
      "Transform existing song ideas from slow Ballads into Club EDM, Lo-fi Chill, Acoustic, or Khmer Fusion using stem separation and AI re-arrangement.",
    specs: [
      { labelKm: "ស្ទីល Remix", labelEn: "Remix Genres", valueKm: "EDM · Lo-fi · Acoustic · Club", valueEn: "EDM · Lo-fi · Acoustic · Club" },
      { labelKm: "ការគាំទ្រ Stems", labelEn: "Stem Workflow", valueKm: "Demucs 2-Stem / 4-Stem", valueEn: "Demucs 2-Stem / 4-Stem" },
      { labelKm: "ការកែល្បឿន", labelEn: "Tempo Shift", valueKm: "ប្តូរ BPM តាមប្រភេទភ្លេង", valueEn: "Custom Target BPM" },
    ],
    steps: [
      {
        titleKm: "១. យកទំនុកច្រៀង ឬបំបែក Stems បទដើម",
        titleEn: "1. Extract Vocals or Reuse Lyrics",
        descKm: "ប្រើ Vocal Separation ដើម្បីទាញយកសំឡេងច្រៀងស្អាត ឬយកទំនុកច្រៀងដើមមកដាក់ក្នុង Create Studio។",
        descEn: "Run Vocal Separation to isolate clean vocals or bring your original lyrics into Create Studio.",
      },
      {
        titleKm: "២. ជ្រើសស្ទីលភ្លេង និង BPM ថ្មី",
        titleEn: "2. Pick a New Genre & BPM",
        descKm: "ប្តូរការពណ៌នាស្ទីលភ្លេងទៅជាស្ទីលថ្មី ដូចជា Lo-fi Chill (85 BPM) ឬ Electro Dance (126 BPM)។",
        descEn: "Swap the style prompt to a fresh genre—like Lo-fi Chill (85 BPM) or Electro Dance (126 BPM).",
      },
      {
        titleKm: "៣. បង្កើតកំណែ Remix & Mix សំឡេង",
        titleEn: "3. Generate & Finalize Remix",
        descKm: "ស្តាប់កំណែថ្មី កែលម្អគុណភាពអូឌីយ៉ូ និងទាញយកឯកសារ WAV សម្រាប់ចែករំលែក។",
        descEn: "Audition your reimagined arrangement, polish audio clarity, and export studio WAV.",
      },
    ],
    useCases: [
      {
        titleKm: "បង្កើតកំណែ Acoustic ពីបទញាក់",
        titleEn: "Acoustic & Unplugged Versions",
        descKm: "បម្លែងបទចម្រៀងញាក់កន្ត្រាក់អារម្មណ៍ទៅជាកំណែព្យាណូ ឬហ្គីតាស្រទន់។",
        descEn: "Strip back energetic tracks into intimate piano or acoustic guitar versions.",
      },
      {
        titleKm: "កែច្នៃបទមនោសញ្ចេតនាទៅជា Club Remix",
        titleEn: "Club, EDM & Dance Remixes",
        descKm: "បន្ថែម Drop, Sub-bass និងចង្វាក់ស្គរ 124–128 BPM សម្រាប់ពិធីជប់លៀង និងក្លឹប។",
        descEn: "Add festival synth drops, punchy basslines, and 124–128 BPM dance grooves.",
      },
      {
        titleKm: "កែច្នៃស្ទីលខ្មែររួមសម័យ",
        titleEn: "Khmer Traditional-Meets-Modern",
        descKm: "រក្សាទំនុកច្រៀង និងសាច់ភ្លេងដើម តែប្តូរឧបករណ៍ទៅជា Hip-Hop ឬ Synthwave។",
        descEn: "Keep classic melodies and lyrics while re-scoring with Hip-Hop or Synthwave textures.",
      },
      {
        titleKm: "សាកល្បងទិសដៅផលិតកម្មច្រើនប្រភេទ",
        titleEn: "Multi-Genre A/B Testing",
        descKm: "ផលិត ៣–៤ កំណែខុសៗគ្នាពីបទតែមួយដើម្បីជ្រើសរើសកំណែដែលស៊ីនឹងទីផ្សារបំផុត។",
        descEn: "Test 3–4 genre directions from one song concept before committing to final production.",
      },
    ],
    faqs: [
      {
        qKm: "តើខ្ញុំអាចបំបែកសំឡេងច្រៀងចេញពីបទដើមមុន Remix បានទេ?",
        qEn: "Can I separate vocals from an existing track before remixing?",
        aKm: "បាន។ អ្នកអាចប្រើឧបករណ៍ Vocal Separation ឬ Stem Separation ក្នុង Studio ដើម្បីទាញយកសំឡេងច្រៀងស្អាតជាមុន។",
        aEn: "Yes. Use Vocal Separation or Stem Separation inside Studio to isolate clean vocals first.",
      },
    ],
  },
  "music-cover-generator": {
    slug: "music-cover-generator",
    studioPath: "/voice-conversion",
    icon: Mic2,
    badgeKm: "បង្កើតតន្ត្រី · Music Cover Generator",
    badgeEn: "Create · Music Cover Generator",
    titleKm: "បង្កើតបទចម្រៀង Cover ដោយមានការអនុញ្ញាត និងសុវត្ថិភាព",
    titleEn: "Authorized AI Song Covers with Vocal Separation & RVC",
    descKm:
      "បង្កើតបទ Cover ឬ Demo ចម្រៀងដោយបំបែកសំឡេងច្រៀងចេញពីភ្លេងសុទ្ធ រួចបម្លែងសំឡេងច្រៀងតាមរយៈម៉ូដែល RVC ដែលមានការអនុញ្ញាតត្រឹមត្រូវ។",
    descEn:
      "Produce authorized cover demos by separating vocals from the instrumental and converting the vocal track with consented RVC voice models.",
    showConsentBanner: true,
    specs: [
      { labelKm: "ដំណើរការស្នូល", labelEn: "Core Pipeline", valueKm: "Demucs + RVC v2", valueEn: "Demucs + RVC v2" },
      { labelKm: "ការកែ Pitch", labelEn: "Pitch Control", valueKm: "-12 ដល់ +12 Semitones", valueEn: "-12 to +12 Semitones" },
      { labelKm: "គោលការណ៍សិទ្ធិ", labelEn: "Authorization", valueKm: "តម្រូវឱ្យមានការយល់ព្រម", valueEn: "Consent-Verified Only" },
    ],
    steps: [
      {
        titleKm: "១. បំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធ",
        titleEn: "1. Separate Vocals & Instrumental",
        descKm: "បើអ្នកមានឯកសារបទពេញ សូមរត់ Vocal Separation ជាមុនដើម្បីបាន Dry Vocal ស្អាត និងភ្លេងសុទ្ធ។",
        descEn: "If starting from a full mix, run Vocal Separation first to extract a clean dry vocal and backing track.",
      },
      {
        titleKm: "២. បម្លែងសំឡេងជាមួយម៉ូដែលដែលបានអនុញ្ញាត",
        titleEn: "2. Convert with Authorized RVC Model",
        descKm: "ជ្រើសរើសម៉ូដែលសំឡេងក្នុង Voice Conversion និងកំណត់ Pitch (0, +12, -12) ឱ្យត្រូវជួរសំឡេង។",
        descEn: "Choose a consented voice model in Voice Conversion and set Pitch Shift (0, +12, or -12) to match.",
      },
      {
        titleKm: "៣. ផ្គុំសំឡេងជាមួយភ្លេងសុទ្ធវិញ",
        titleEn: "3. Mix Converted Vocal & Instrumental",
        descKm: "ទាញយកសំឡេងច្រៀងថ្មី និងភ្លេងសុទ្ធ ដើម្បីផ្គុំបញ្ចូលគ្នាជាបទ Cover ពេញលេញ។",
        descEn: "Export the converted vocal WAV and combine it cleanly with your instrumental stem.",
      },
    ],
    useCases: [
      {
        titleKm: "សាកល្បងសំឡេងអ្នកចម្រៀងលើបទ Demo",
        titleEn: "Vocal Auditions & Key Testing",
        descKm: "ផលិតករអាចស្តាប់សាកល្បងថាតើបទ Demo សមនឹងសំឡេងប្រុស ឬស្រី និង Key ណាល្អបំផុត។",
        descEn: "Audition how a song demo fits different vocal timbres and keys before final studio recording.",
      },
      {
        titleKm: "ថតសំឡេងខ្លួនឯងបម្លែងជាសំឡេង Demo",
        titleEn: "Self-Sung Guide Covers",
        descKm: "ច្រៀងបទផ្ទាល់ខ្លួន រួចបម្លែងជាម៉ូដែលសំឡេងដែលបានអនុញ្ញាតដើម្បីប្រៀបធៀប។",
        descEn: "Sing your own guide vocal and audition it through an authorized studio voice model.",
      },
      {
        titleKm: "បន្ថែមស្រទាប់ Harmony Cover",
        titleEn: "Duet & Harmony Layering",
        descKm: "បង្កើតសំឡេងបន្ទរប្រុស-ស្រីបន្ថែមលើបទ Cover ដោយរក្សាចង្វាក់ដើម។",
        descEn: "Create complementary duet or backing harmony layers while preserving original timing.",
      },
      {
        titleKm: "គោរពសិទ្ធិអ្នកនិពន្ធ និងម្ចាស់សំឡេង",
        titleEn: "Rights-Respecting Workflow",
        descKm: "គាំទ្រការប្រើប្រាស់សម្រាប់ការសិក្សា ការសាកល្បង និងស្នាដៃដែលមានការអនុញ្ញាតត្រឹមត្រូវ។",
        descEn: "Designed strictly for authorized creative covers, demos, and licensed vocal models.",
      },
    ],
    faqs: [
      {
        qKm: "តើខ្ញុំត្រូវការឯកសារអ្វីខ្លះដើម្បីធ្វើបទ Cover បានច្បាស់?",
        qEn: "What input gives the cleanest AI cover vocal?",
        aKm: "សំឡេងច្រៀងស្អាតគ្មានភ្លេងលាយ (Dry Vocal) ជាទម្រង់ WAV ឬ FLAC ផ្តល់លទ្ធផលច្បាស់ និងធម្មជាតិបំផុត។",
        aEn: "A clean, dry vocal track (with background music removed via Vocal Separation) in WAV or FLAC yields the best clarity.",
      },
      {
        qKm: "តើខ្ញុំអាចបង្កើត Cover ដោយប្រើសំឡេងអ្នកដទៃដោយគ្មានការអនុញ្ញាតបានទេ?",
        qEn: "Can I create covers using someone else's voice without permission?",
        aKm: "មិនបានទេ។ គ្រប់ការប្រើប្រាស់ម៉ូដែលសំឡេងក្នុង MusicKH AI ត្រូវគោរពតាមគោលការណ៍សិទ្ធិ និងការយល់ព្រមពីម្ចាស់សំឡេង។",
        aEn: "No. All voice models in MusicKH AI must be used strictly in accordance with voice-owner consent and copyright rules.",
      },
    ],
  },
};

const CREATE_TOOL_TABS: Array<{ slug: CreateToolSlug; km: string; en: string }> = [
  { slug: "ai-music-generator", km: "បង្កើតតន្ត្រី AI", en: "AI Music" },
  { slug: "lyrics-generator", km: "ទំនុកច្រៀង", en: "Lyrics" },
  { slug: "instrumental-generator", km: "ភ្លេងសុទ្ធ", en: "Instrumental" },
  { slug: "song-extension", km: "បន្តបទចម្រៀង", en: "Extension" },
  { slug: "music-remix", km: "កែច្នៃ Remix", en: "Remix" },
  { slug: "music-cover-generator", km: "បទ Cover", en: "Cover" },
];

export function CreateToolLandingView({ slug }: { slug: CreateToolSlug }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const tool = CREATE_TOOLS[slug];
  const Icon = tool.icon;
  const studioHref = useStudioHref(tool.studioPath);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  return (
    <PublicPageShell
      breadcrumbs={[
        { labelKm: "បង្កើត", labelEn: "Create", href: "/ai-music-generator" },
        { labelKm: CREATE_TOOL_TABS.find((t) => t.slug === slug)?.km || "", labelEn: CREATE_TOOL_TABS.find((t) => t.slug === slug)?.en || "" },
      ]}
    >
      {/* Clean Centered Editorial Hero */}
      <section className="section-enter pt-6 pb-10 sm:pt-10 sm:pb-12 text-center">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <Icon className="h-3.5 w-3.5 text-[#EC168C]" />
            <span>{isKm ? tool.badgeKm : tool.badgeEn}</span>
          </div>

          <h1 className="fluid-hero-title font-bold tracking-tight text-[var(--text-primary)]">
            {isKm ? tool.titleKm : tool.titleEn}
          </h1>

          <p className="fluid-body mx-auto max-w-2xl text-[var(--text-secondary)]">
            {isKm ? tool.descKm : tool.descEn}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href={studioHref}
              className="btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold"
            >
              <Sparkles className="h-4 w-4" />
              {isKm ? "បើកក្នុង Studio" : "Open in Studio"}
            </Link>
            <Link
              href="/tutorials"
              className="btn-secondary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium"
            >
              <BookOpen className="h-4 w-4" />
              {isKm ? "មើលមេរៀនណែនាំ" : "View Tutorials"}
            </Link>
          </div>
        </div>

        {/* 3-Column Specs Strip */}
        <div className="mx-auto mt-10 max-w-4xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
          {tool.specs.map((spec) => (
            <div key={spec.labelEn} className="px-5 py-4 text-center space-y-1">
              <div className="text-xs text-[var(--text-muted)]">{isKm ? spec.labelKm : spec.labelEn}</div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">{isKm ? spec.valueKm : spec.valueEn}</div>
            </div>
          ))}
        </div>

        {/* Seamless Switcher Across All 6 Create Tools */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {CREATE_TOOL_TABS.map((tab) => {
            const active = tab.slug === slug;
            return (
              <Link
                key={tab.slug}
                href={`/${tab.slug}`}
                className={`inline-flex h-8.5 items-center rounded-lg px-3.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#EC168C]/15 text-[#EC168C] border border-[#EC168C]/35"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {isKm ? tab.km : tab.en}
              </Link>
            );
          })}
        </div>
      </section>

      {tool.showConsentBanner && (
        <section className="studio-panel rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 border-emerald-500/25">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {isKm ? "គោលការណ៍សិទ្ធិ និងការយល់ព្រមពីម្ចាស់សំឡេង" : "Mandatory Authorization & Voice-Owner Consent"}
            </h2>
            <p className="text-xs leading-6 text-[var(--text-secondary)]">
              {isKm
                ? "ដំណើរការបង្កើតបទ Cover ត្រូវគោរពសិទ្ធិអ្នកនិពន្ធ និងប្រើតែម៉ូដែលសំឡេងដែលមានការអនុញ្ញាតត្រឹមត្រូវប៉ុណ្ណោះ។"
                : "Cover workflows must respect copyright and use only authorized, consent-verified voice models."}
            </p>
          </div>
        </section>
      )}

      {/* 3-Step Workflow */}
      <section className="space-y-5">
        <div className="text-center max-w-2xl mx-auto space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#EC168C]">
            {isKm ? "របៀបដំណើរការ" : "How It Works"}
          </p>
          <h2 className="fluid-h2 font-bold text-[var(--text-primary)]">
            {isKm ? "៣ ជំហានងាយៗក្នុង Music Studio" : "3 Simple Steps in Music Studio"}
          </h2>
        </div>

        <div className="cascade-drop grid gap-5 md:grid-cols-3">
          {tool.steps.map((step) => (
            <article key={step.titleEn} className="studio-panel rounded-xl p-6 space-y-3">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {isKm ? step.titleKm : step.titleEn}
              </h3>
              <p className="text-sm leading-6 text-[var(--text-secondary)]">
                {isKm ? step.descKm : step.descEn}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Use Cases */}
      <section className="space-y-5">
        <div className="max-w-2xl space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#00B8CC]">
            {isKm ? "ការប្រើប្រាស់ជាក់ស្តែង" : "Use Cases"}
          </p>
          <h2 className="fluid-h2 font-bold text-[var(--text-primary)]">
            {isKm ? "សមស្របសម្រាប់សិល្បករ ផលិតករ និងអ្នកបង្កើតមាតិកា" : "Built for artists, producers & creators"}
          </h2>
        </div>

        <div className="cascade-drop grid gap-4 sm:grid-cols-2">
          {tool.useCases.map((uc) => (
            <div key={uc.titleEn} className="studio-panel flex items-start gap-3.5 rounded-xl p-5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#EC168C]" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {isKm ? uc.titleKm : uc.titleEn}
                </h3>
                <p className="text-xs leading-6 text-[var(--text-secondary)]">
                  {isKm ? uc.descKm : uc.descEn}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Tool FAQ (Single-open accordion) */}
      <section className="mx-auto max-w-4xl space-y-4">
        <h2 className="text-center text-xl font-bold text-[var(--text-primary)]">
          {isKm ? "សំណួរញឹកញាប់" : "Frequently Asked Questions"}
        </h2>
        <div className="space-y-3">
          {tool.faqs.map((faq, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={faq.qEn} className="studio-panel rounded-xl p-5">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 text-left text-sm font-semibold text-[var(--text-primary)]"
                >
                  <span>{isKm ? faq.qKm : faq.qEn}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-150 ${
                      isOpen ? "rotate-180 text-[#EC168C]" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-3 border-t border-[var(--border-subtle)] pt-3 text-sm leading-6 text-[var(--text-secondary)]">
                    {isKm ? faq.aKm : faq.aEn}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-6 py-12 text-center sm:px-12 space-y-4">
        <h2 className="fluid-cta-title font-bold text-[var(--text-primary)]">
          {isKm ? "ត្រៀមសាកល្បងបង្កើតតន្ត្រីក្នុង Studio ហើយឬនៅ?" : "Ready to create inside MusicKH AI Studio?"}
        </h2>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href={studioHref}
            className="btn-primary inline-flex min-h-11 items-center gap-2 rounded-xl px-6 text-xs font-semibold"
          >
            <Sparkles className="h-4 w-4" />
            <span>{isKm ? "បើកឧបករណ៍នេះក្នុង Studio" : "Open Tool in Studio"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/documentation"
            className="btn-secondary inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
          >
            <span>{isKm ? "អានឯកសារណែនាំ" : "Read Documentation"}</span>
          </Link>
        </div>
      </section>
    </PublicPageShell>
  );
}
