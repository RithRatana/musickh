"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioWaveform,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Disc3,
  FileAudio,
  Scissors,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useStudioHref } from "@/lib/use-site-urls";
import { useI18n } from "@/i18n/I18nProvider";

export type AudioToolSlug =
  | "vocal-separation"
  | "stem-separation"
  | "audio-enhancer"
  | "audio-converter"
  | "audio-trimmer";

interface ToolSpec {
  slug: AudioToolSlug;
  studioPath: string;
  icon: typeof AudioWaveform;
  badgeKm: string;
  badgeEn: string;
  titleKm: string;
  titleEn: string;
  descKm: string;
  descEn: string;
  specs: Array<{ labelKm: string; labelEn: string; valueKm: string; valueEn: string }>;
  steps: Array<{ titleKm: string; titleEn: string; descKm: string; descEn: string }>;
  useCases: Array<{ titleKm: string; titleEn: string; descKm: string; descEn: string }>;
  faqs: Array<{ qKm: string; qEn: string; aKm: string; aEn: string }>;
}

const AUDIO_TOOLS: Record<AudioToolSlug, ToolSpec> = {
  "vocal-separation": {
    slug: "vocal-separation",
    studioPath: "/stem-splitter",
    icon: AudioWaveform,
    badgeKm: "ឧបករណ៍អូឌីយ៉ូ · បំបែកសំឡេងច្រៀង",
    badgeEn: "Audio Tool · Vocal Separation",
    titleKm: "បំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធដោយ AI",
    titleEn: "Isolate Clean Vocals & Instrumentals with AI",
    descKm:
      "ដកសំឡេងច្រៀងចេញពីបទចម្រៀង ឬទាញយកភ្លេងសុទ្ធយ៉ាងច្បាស់ដោយប្រើម៉ាស៊ីន Demucs — សមស្របសម្រាប់ Karaoke, Cover និងការត្រៀមសំឡេង RVC។",
    descEn:
      "Extract studio-clean vocals and backing instrumentals from any track with Demucs — ideal for karaoke, covers, and dry-vocal RVC prep.",
    specs: [
      { labelKm: "ម៉ាស៊ីន AI", labelEn: "Separation Engine", valueKm: "Demucs Neural DSP", valueEn: "Demucs Neural DSP" },
      { labelKm: "លទ្ធផល Output", labelEn: "Outputs", valueKm: "Vocals + Instrumental", valueEn: "Vocals + Instrumental" },
      { labelKm: "ទម្រង់គាំទ្រ", labelEn: "Input Formats", valueKm: "WAV · MP3 · FLAC (≤50MB)", valueEn: "WAV · MP3 · FLAC (≤50MB)" },
    ],
    steps: [
      {
        titleKm: "១. បញ្ចូលបទចម្រៀង",
        titleEn: "1. Upload Your Track",
        descKm: "បង្ហោះឯកសារ WAV, MP3 ឬ FLAC នៅក្នុង Studio Separation (គាំទ្ររហូតដល់ 50MB)។",
        descEn: "Upload a WAV, MP3, or FLAC audio track inside Studio Separation (up to 50MB).",
      },
      {
        titleKm: "២. ដំណើរការបំបែកដោយ AI",
        titleEn: "2. Run AI Isolation",
        descKm: "ម៉ាស៊ីន Demucs វិភាគ និងបំបែកសំឡេងច្រៀងចេញពីភ្លេងសុទ្ធដោយស្វ័យប្រវត្តិ។",
        descEn: "Demucs separates lead vocals from the backing instrumental mix in an isolated worker queue.",
      },
      {
        titleKm: "៣. ស្តាប់ និងទាញយក",
        titleEn: "3. Preview & Export",
        descKm: "ស្តាប់ផ្ទៀងផ្ទាត់សំឡេងច្រៀង និងភ្លេងសុទ្ធដាច់ដោយឡែក រួចទាញយកជា WAV គុណភាពខ្ពស់។",
        descEn: "Solo-preview both the isolated vocal and instrumental tracks, then download in high-quality WAV.",
      },
    ],
    useCases: [
      {
        titleKm: "បង្កើតភ្លេងសុទ្ធ Karaoke",
        titleEn: "Karaoke & Backing Tracks",
        descKm: "ទាញយកភ្លេងសុទ្ធស្អាតសម្រាប់ហាត់ច្រៀង ឬសម្ដែងផ្ទាល់។",
        descEn: "Create clean vocal-free backing tracks for rehearsals, acoustic sets, or karaoke.",
      },
      {
        titleKm: "ត្រៀមសំឡេងស្អាតសម្រាប់ RVC",
        titleEn: "Dry Vocal Prep for RVC",
        descKm: "ដកភ្លេងចេញមុនយកសំឡេងច្រៀងទៅបម្លែងសំឡេង RVC ដើម្បីឱ្យលទ្ធផលច្បាស់ល្អ។",
        descEn: "Strip backing music first so RVC voice conversion receives a pure vocal signal.",
      },
      {
        titleKm: "ធ្វើ Remix និង Mashup",
        titleEn: "Acapella & Mashups",
        descKm: "ទាញយកសំឡេង Acapella សម្រាប់ផ្គុំជាមួយចង្វាក់ភ្លេងថ្មី។",
        descEn: "Extract clean acapella vocals to layer over fresh beats and creative arrangements.",
      },
      {
        titleKm: "សិក្សាចង្វាក់ និងសំនៀងច្រៀង",
        titleEn: "Vocal Study & Practice",
        descKm: "ស្តាប់លម្អិតពីបច្ចេកទេសច្រៀង និងការរៀបចំភ្លេងដាច់ដោយឡែក។",
        descEn: "Study phrasing, harmonies, and arrangement details by listening to isolated layers.",
      },
    ],
    faqs: [
      {
        qKm: "តើគួរ Upload ទម្រង់អ្វីដើម្បីឱ្យការបំបែកសំឡេងស្អាតបំផុត?",
        qEn: "Which audio format gives the cleanest vocal separation?",
        aKm: "ឯកសារ WAV ឬ FLAC គុណភាពដើមផ្ដល់លទ្ធផលស្អាតជាង MP3 bitrate ទាប។",
        aEn: "Lossless WAV or FLAC files provide noticeably cleaner separation than heavily compressed MP3s.",
      },
      {
        qKm: "តើឯកសារដែលខ្ញុំ Upload ត្រូវបានរក្សាជាឯកជនទេ?",
        qEn: "Are my uploaded songs kept private?",
        aKm: "បាទ/ចាស។ គ្រប់ឯកសារទាំងអស់ត្រូវបានរក្សាទុកជាឯកជនក្នុងគណនី Studio របស់អ្នក។",
        aEn: "Yes. All uploaded audio and separated outputs remain strictly private in your Studio Library.",
      },
    ],
  },
  "stem-separation": {
    slug: "stem-separation",
    studioPath: "/stem-splitter",
    icon: Disc3,
    badgeKm: "ឧបករណ៍អូឌីយ៉ូ · បំបែក 4-Stems",
    badgeEn: "Audio Tool · Multi-Stem Separation",
    titleKm: "បំបែកបទចម្រៀងជា ៤ ផ្នែកដាច់ដោយឡែក (Stems)",
    titleEn: "Split Any Song into 4 Isolated Audio Stems",
    descKm:
      "បំបែកបទចម្រៀងពេញមួយបទទៅជា Vocals, Drums, Bass និង Other Instruments សម្រាប់ការកាត់ត Remix, Mixing និងការផលិតភ្លេងអាជីព។",
    descEn:
      "Deconstruct full stereo mixes into isolated Vocals, Drums, Bass, and Other instruments for DAW mixing, remixing, and live performance.",
    specs: [
      { labelKm: "ចំនួន Stems", labelEn: "Stem Channels", valueKm: "4-Stem (Vocals · Drums · Bass · Other)", valueEn: "4-Stem (Vocals · Drums · Bass · Other)" },
      { labelKm: "ម៉ាស៊ីន AI", labelEn: "AI Architecture", valueKm: "Demucs Multi-Stem", valueEn: "Demucs Multi-Stem" },
      { labelKm: "គុណភាព Export", labelEn: "Export Quality", valueKm: "WAV 44.1kHz Stereo", valueEn: "WAV 44.1kHz Stereo" },
    ],
    steps: [
      {
        titleKm: "១. ជ្រើសរើសបទចម្រៀងដើម",
        titleEn: "1. Upload Full Mix",
        descKm: "បង្ហោះឯកសារអូឌីយ៉ូ Stereo របស់អ្នកចូលទៅក្នុងទំព័រ Separation ក្នុង Studio។",
        descEn: "Upload your full stereo mix in WAV, FLAC, or MP3 inside Studio Separation.",
      },
      {
        titleKm: "២. ជ្រើសរើសមុខងារ 4-Stem",
        titleEn: "2. Select 4-Stem Mode",
        descKm: "ជ្រើសរើសការបំបែក ៤ ផ្នែក (Vocals, Drums, Bass, Other) ហើយចុចចាប់ផ្ដើម។",
        descEn: "Choose 4-Stem separation to isolate vocals, drums, bass, and melodic instruments.",
      },
      {
        titleKm: "៣. ទាញយក Stem នីមួយៗ",
        titleEn: "3. Export Individual Stems",
        descKm: "ទាញយកឯកសារ Stem ទាំង ៤ ដើម្បីយកទៅកាត់តបន្តក្នុង DAW ដូចជា FL Studio, Ableton ឬ Logic Pro។",
        descEn: "Download each stem individually to drop straight into Ableton, FL Studio, or Logic Pro.",
      },
    ],
    useCases: [
      {
        titleKm: "Remix & Beat Production",
        titleEn: "DJ Remixes & Re-arrangements",
        descKm: "រក្សាទុកសំឡេងច្រៀង និងភ្លេងគោល ហើយជំនួស Drums ឬ Bass ថ្មី។",
        descEn: "Swap out drums or basslines while keeping original vocals and melodies intact.",
      },
      {
        titleKm: "ហាត់លេងឧបករណ៍ភ្លេង",
        titleEn: "Instrument Practice Tracks",
        descKm: "បិទសំឡេង Drums ឬ Bass ដើម្បីហាត់លេងផ្ទាល់ជាមួយបទដើម។",
        descEn: "Mute drums, bass, or vocals to create custom play-along practice mixes.",
      },
      {
        titleKm: "Re-balancing Mix ចាស់ៗ",
        titleEn: "Re-balancing Existing Mixes",
        descKm: "បន្ថែម ឬបន្ថយកម្រិតសំឡេង Vocals ឬ Bass ដោយមិនចាំបាច់មាន Project ដើម។",
        descEn: "Adjust vocal or bass levels when original multitrack project files are unavailable.",
      },
      {
        titleKm: "Sound Design & Sampling",
        titleEn: "Clean Sampling & Sound Design",
        descKm: "ដកស្រង់ផ្នែកឧបករណ៍ភ្លេងស្អាតសម្រាប់ការច្នៃប្រឌិតសំឡេងថ្មី។",
        descEn: "Isolate clean percussive or harmonic elements for authorized creative sound design.",
      },
    ],
    faqs: [
      {
        qKm: "តើ 4-Stem និង 2-Stem ខុសគ្នាដូចម្តេច?",
        qEn: "What is the difference between 2-Stem and 4-Stem?",
        aKm: "2-Stem បំបែកតែ Vocals + Instrumental ចំណែក 4-Stem បំបែកលម្អិតជា Vocals, Drums, Bass និង Other។",
        aEn: "2-Stem outputs Vocals + Instrumental, while 4-Stem separates Vocals, Drums, Bass, and Other instruments.",
      },
      {
        qKm: "តើអាចយកឯកសារ Stem ទៅដាក់ក្នុង DAW បានភ្លាមទេ?",
        qEn: "Are exported stems ready for DAWs?",
        aKm: "បាន។ គ្រប់ Stem មានប្រវែង និង Timing ស្មើគ្នា 100% ងាយស្រួលទាញចូល DAW។",
        aEn: "Yes. All 4 stems stay sample-aligned so they sync immediately on any DAW timeline.",
      },
    ],
  },
  "audio-enhancer": {
    slug: "audio-enhancer",
    studioPath: "/dashboard/audio-enhancement",
    icon: Wand2,
    badgeKm: "ឧបករណ៍អូឌីយ៉ូ · សម្អាតសំឡេង",
    badgeEn: "Audio Tool · Audio Enhancer",
    titleKm: "សម្អាតសំឡេងរំខាន និងបង្កើនគុណភាពអូឌីយ៉ូ",
    titleEn: "Reduce Background Noise & Polish Vocal Clarity",
    descKm:
      "កែលម្អឯកសារសំឡេងដែលថតតាមទូរសព្ទ ឬបន្ទប់ធម្មតា ដោយកាត់បន្ថយសំឡេងរំខានផ្ទៃខាងក្រោយ និងសម្រួលកម្រិតសំឡេងឱ្យច្បាស់ស្មើគ្នា។",
    descEn:
      "Clean up home-mic or mobile recordings by suppressing background hiss, balancing loudness, and sharpening vocal presence.",
    specs: [
      { labelKm: "ដំណើរការ DSP", labelEn: "DSP Pipeline", valueKm: "Noise Reduction + Loudness Norm", valueEn: "Noise Reduction + Loudness Norm" },
      { labelKm: "សមស្របសម្រាប់", labelEn: "Best For", valueKm: "Vocals · Podcasts · Demos", valueEn: "Vocals · Podcasts · Demos" },
      { labelKm: "ល្បឿនដំណើរការ", labelEn: "Processing Speed", valueKm: "រហ័សតាម FFmpeg DSP", valueEn: "Fast FFmpeg DSP Pipeline" },
    ],
    steps: [
      {
        titleKm: "១. បង្ហោះឯកសារសំឡេងដើម",
        titleEn: "1. Upload Raw Recording",
        descKm: "ជ្រើសរើសឯកសារសំឡេងច្រៀង ឬសំឡេងនិយាយដែលមានសំឡេងរំខាន។",
        descEn: "Upload your raw vocal take, voiceover, or podcast clip inside Audio Enhancement.",
      },
      {
        titleKm: "២. ជ្រើសរើសកម្រិតកែលម្អ",
        titleEn: "2. Choose Cleanup Settings",
        descKm: "កំណត់កម្រិតកាត់បន្ថយ Noise និងតុល្យភាពកម្រិតសំឡេងឱ្យសមស្រប។",
        descEn: "Apply noise suppression, high-pass filtering, and loudness normalization.",
      },
      {
        titleKm: "៣. ប្រៀបធៀប និងទាញយក",
        titleEn: "3. Compare & Download",
        descKm: "ស្តាប់ប្រៀបធៀបសំឡេងមុន និងក្រោយ រួចទាញយកទៅប្រើ ឬបន្តទៅ RVC។",
        descEn: "A/B compare original vs. enhanced audio and download your polished file.",
      },
    ],
    useCases: [
      {
        titleKm: "សម្អាតសំឡេងថតតាមទូរសព្ទ",
        titleEn: "Mobile & Home Mic Cleanup",
        descKm: "កាត់បន្ថយសំឡេងកង្ហារ ម៉ាស៊ីនត្រជាក់ និងសំឡេងរំខានក្នុងបន្ទប់។",
        descEn: "Remove fan hum, AC noise, and room hiss from everyday recordings.",
      },
      {
        titleKm: "Podcast & Voiceover ខ្មែរ",
        titleEn: "Podcasts & Voiceovers",
        descKm: "ធ្វើឱ្យសំឡេងនិយាយច្បាស់ ណែន និងមានកម្រិតសំឡេងស្មើគ្នាសម្រាប់ YouTube / TikTok។",
        descEn: "Deliver crisp, consistent speech loudness for video narration and podcasts.",
      },
      {
        titleKm: "ត្រៀមសំឡេងមុនបម្លែង RVC",
        titleEn: "Pre-RVC Vocal Polishing",
        descKm: "សម្អាត Noise មុនចូល RVC ដើម្បីការពារកុំឱ្យមានសំឡេងរំខានចម្លែក។",
        descEn: "Eliminate background artifacts before running RVC voice conversion.",
      },
      {
        titleKm: "សម្រួលកម្រិតសំឡេង Demo",
        titleEn: "Demo Loudness Balancing",
        descKm: "ធ្វើឱ្យបទ Demo លឺច្បាស់ល្អមុនផ្ញើជូនអតិថិជន ឬក្រុមការងារ។",
        descEn: "Normalize quiet acoustic demos to comfortable listening levels.",
      },
    ],
    faqs: [
      {
        qKm: "តើ Audio Enhancer ធ្វើឱ្យសំឡេងបាត់ភាពធម្មជាតិទេ?",
        qEn: "Does Audio Enhancer make vocals sound robotic?",
        aKm: "ទេ។ ប្រព័ន្ធ DSP សម្រួលសំឡេងរំខានយ៉ាងស្រទន់ ដោយរក្សាសំនៀងដើមរបស់អ្នកច្រៀង។",
        aEn: "No. Our DSP chain targets background noise gently while preserving natural vocal harmonics.",
      },
    ],
  },
  "audio-converter": {
    slug: "audio-converter",
    studioPath: "/audio-converter",
    icon: FileAudio,
    badgeKm: "ឧបករណ៍អូឌីយ៉ូ · បម្លែងទម្រង់",
    badgeEn: "Audio Tool · Audio Converter",
    titleKm: "បម្លែងទម្រង់ឯកសារសំឡេងរហ័ស និងរក្សាគុណភាព",
    titleEn: "Convert Audio Formats Cleanly Across WAV, MP3, FLAC & OGG",
    descKm:
      "បម្លែងឯកសារអូឌីយ៉ូរវាង WAV, MP3, FLAC, M4A និង OGG ដោយរក្សាគុណភាពសំឡេងខ្ពស់ សម្រាប់ការបង្ហោះចែករំលែក ឬយកទៅកាត់តបន្ត។",
    descEn:
      "Transcode audio files between WAV, MP3, FLAC, M4A, and OGG with clean sample-rate handling and selectable bitrates.",
    specs: [
      { labelKm: "ទម្រង់ Output", labelEn: "Target Formats", valueKm: "WAV · MP3 · FLAC · OGG", valueEn: "WAV · MP3 · FLAC · OGG" },
      { labelKm: "Bitrate គុណភាពខ្ពស់", labelEn: "High Bitrate", valueKm: "រហូតដល់ 320kbps / Lossless", valueEn: "Up to 320kbps / Lossless" },
      { labelKm: "ដំណើរការដោយ", labelEn: "Powered By", valueKm: "FFmpeg Studio Engine", valueEn: "FFmpeg Studio Engine" },
    ],
    steps: [
      {
        titleKm: "១. ជ្រើសរើសឯកសារអូឌីយ៉ូ",
        titleEn: "1. Upload Source Audio",
        descKm: "បង្ហោះឯកសារសំឡេងរបស់អ្នកចូលទៅក្នុង Audio Converter ក្នុង Studio។",
        descEn: "Upload any supported audio file into the Studio Audio Converter.",
      },
      {
        titleKm: "២. កំណត់ទម្រង់ និងគុណភាព",
        titleEn: "2. Pick Target Format",
        descKm: "ជ្រើសរើស WAV (Lossless), FLAC, OGG ឬ MP3 (192k / 320k) តាមតម្រូវការ។",
        descEn: "Select WAV (lossless), FLAC, OGG, or MP3 (192kbps / 320kbps).",
      },
      {
        titleKm: "៣. បម្លែង និងទាញយកភ្លាមៗ",
        titleEn: "3. Convert & Download",
        descKm: "ចុច Convert ហើយទាញយកឯកសារថ្មីដែលត្រៀមរួចរាល់សម្រាប់ប្រើប្រាស់។",
        descEn: "Run conversion and download your ready-to-use audio file immediately.",
      },
    ],
    useCases: [
      {
        titleKm: "WAV → MP3 320kbps សម្រាប់បង្ហោះ",
        titleEn: "WAV to 320kbps MP3 for Sharing",
        descKm: "បង្រួមទំហំឯកសារ Master ឱ្យតូចស្រាល ងាយផ្ញើតាម Telegram ឬបង្ហោះលើវេបសាយ។",
        descEn: "Shrink large WAV masters into lightweight 320kbps MP3s for sharing and web playback.",
      },
      {
        titleKm: "M4A / MP3 → WAV សម្រាប់ DAW",
        titleEn: "M4A / MP3 to Uncompressed WAV",
        descKm: "បម្លែងសំឡេងថតពី iPhone (M4A) ទៅជា WAV ដើម្បីងាយកាត់តក្នុងកម្មវិធីភ្លេង។",
        descEn: "Convert mobile M4A voice memos into standard WAV for seamless DAW editing.",
      },
      {
        titleKm: "រក្សាទុកជា FLAC Lossless",
        titleEn: "Lossless FLAC Archiving",
        descKm: "រក្សាគុណភាពសំឡេងដើម 100% តែសន្សំទំហំផ្ទុកជាង WAV។",
        descEn: "Archive studio masters at 100% lossless quality with smaller file footprints.",
      },
      {
        titleKm: "បម្លែងជា OGG សម្រាប់ Game & Web",
        titleEn: "OGG for Web & Interactive Apps",
        descKm: "បង្កើតឯកសារអូឌីយ៉ូស្រាលលឿនសម្រាប់គេហទំព័រ និងហ្គេម។",
        descEn: "Generate efficient OGG audio assets for web apps and game engines.",
      },
    ],
    faqs: [
      {
        qKm: "តើការបម្លែងឯកសារប្រើក្រេឌីតទេ?",
        qEn: "Does audio format conversion cost credits?",
        aKm: "ការបម្លែងទម្រង់អូឌីយ៉ូមូលដ្ឋាន (FFmpeg DSP) មានតម្លៃ 0 ក្រេឌីតសម្រាប់អ្នកប្រើប្រាស់ Studio។",
        aEn: "Standard FFmpeg format conversion is 0 credits for Studio accounts.",
      },
    ],
  },
  "audio-trimmer": {
    slug: "audio-trimmer",
    studioPath: "/dashboard/music-editor",
    icon: Scissors,
    badgeKm: "ឧបករណ៍អូឌីយ៉ូ · កាត់តសំឡេង",
    badgeEn: "Audio Tool · Audio Trimmer",
    titleKm: "កាត់ត និងជ្រើសរើសឈុតសំឡេងយ៉ាងជាក់លាក់",
    titleEn: "Trim & Cut Audio Clips with Precision Timing",
    descKm:
      "កាត់ផ្នែកស្ងាត់ដើម/ចុងបទ ឬជ្រើសរើសឈុត Chorus 30–60 វិនាទីសម្រាប់បង្ហោះលើ TikTok, Reels, YouTube Shorts និង Ringtone។",
    descEn:
      "Remove dead silence at intros/outros or cut exact 30–60 second hooks for TikTok, Reels, YouTube Shorts, and demos.",
    specs: [
      { labelKm: "ភាពជាក់លាក់", labelEn: "Precision", valueKm: "កាត់តាមវិនាទីជាក់លាក់", valueEn: "Exact Start / End Timestamps" },
      { labelKm: "ប្រើប្រាស់សម្រាប់", labelEn: "Ideal For", valueKm: "Hooks · Intros · Clips", valueEn: "Social Hooks · Intros · Clips" },
      { labelKm: "ថ្លៃក្រេឌីត", labelEn: "Credit Cost", valueKm: "0 ក្រេឌីតក្នុង Studio", valueEn: "0 Credits in Studio" },
    ],
    steps: [
      {
        titleKm: "១. បើកឯកសារក្នុង Music Editor",
        titleEn: "1. Load Track in Music Editor",
        descKm: "ជ្រើសរើសបទពី Music Library ឬ Upload ឯកសារអូឌីយ៉ូថ្មី។",
        descEn: "Pick a track from your Music Library or upload a new audio file.",
      },
      {
        titleKm: "២. កំណត់ចំណុចចាប់ផ្ដើម និងបញ្ចប់",
        titleEn: "2. Set Start & End Markers",
        descKm: "ស្តាប់ផ្ទៀងផ្ទាត់ និងកំណត់វិនាទីចាប់ផ្ដើម-បញ្ចប់នៃឈុតដែលអ្នកចង់កាត់យក។",
        descEn: "Preview the waveform and set exact start/end timestamps for your clip.",
      },
      {
        titleKm: "៣. កាត់ និងទាញយកភ្លាមៗ",
        titleEn: "3. Export Trimmed Audio",
        descKm: "ចុច Trim ហើយទាញយកឈុតសំឡេងស្អាតសម្រាប់យកទៅប្រើប្រាស់ភ្លាមៗ។",
        descEn: "Click Trim and download your clean, ready-to-post audio snippet.",
      },
    ],
    useCases: [
      {
        titleKm: "កាត់ឈុត Chorus សម្រាប់ TikTok / Reels",
        titleEn: "30s–60s Social Media Hooks",
        descKm: "ជ្រើសរើសផ្នែកពិរោះបំផុតនៃបទចម្រៀងដើម្បីផ្សព្វផ្សាយលើបណ្តាញសង្គម។",
        descEn: "Extract the catchiest 30–60 seconds of your song for short-form video.",
      },
      {
        titleKm: "កាត់ចន្លោះស្ងាត់ដើម និងចុងបទ",
        titleEn: "Clean Intro & Outro Silence",
        descKm: "ដកផ្នែកស្ងាត់ ឬសំឡេងរាប់លេខមុនច្រៀងចេញឱ្យបទចាប់ផ្ដើមស្អាត។",
        descEn: "Trim count-ins, mic clicks, or trailing silence for a clean finish.",
      },
      {
        titleKm: "កាត់ឈុតគំរូ (Sample Clips)",
        titleEn: "Short Preview Snippets",
        descKm: "បង្កើតឈុតស្តាប់ខ្លីៗសម្រាប់ផ្ញើជូនអតិថិជន ឬដៃគូសហការ។",
        descEn: "Create quick preview clips for clients, collaborators, or demos.",
      },
      {
        titleKm: "កាត់សំឡេងសម្រាប់ Video Intro",
        titleEn: "YouTube & Podcast Intros",
        descKm: "កាត់ភ្លេង 5–15 វិនាទីឱ្យស៊ីជម្រៅជាមួយវីដេអូបើកឆាករបស់អ្នក។",
        descEn: "Cut tight 5–15 second stingers and bumpers for intros and outros.",
      },
    ],
    faqs: [
      {
        qKm: "តើការកាត់សំឡេងប៉ះពាល់ដល់ឯកសារដើមទេ?",
        qEn: "Does trimming overwrite my original file?",
        aKm: "ទេ។ ឯកសារដើមនៅរក្សាទុកដដែល ហើយប្រព័ន្ធបង្កើតឯកសារថ្មីដែលបានកាត់ជូនអ្នក។",
        aEn: "No. Your original file stays untouched while a new trimmed copy is exported.",
      },
    ],
  },
};

const AUDIO_TOOL_TABS: Array<{ slug: AudioToolSlug; km: string; en: string }> = [
  { slug: "vocal-separation", km: "បំបែកសំឡេងច្រៀង", en: "Vocal Separation" },
  { slug: "stem-separation", km: "បំបែក 4-Stems", en: "Stem Separation" },
  { slug: "audio-enhancer", km: "សម្អាតសំឡេង", en: "Audio Enhancer" },
  { slug: "audio-converter", km: "បម្លែងទម្រង់", en: "Audio Converter" },
  { slug: "audio-trimmer", km: "កាត់តសំឡេង", en: "Audio Trimmer" },
];

export function AudioToolLandingView({ slug }: { slug: AudioToolSlug }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const tool = AUDIO_TOOLS[slug];
  const Icon = tool.icon;
  const studioHref = useStudioHref(tool.studioPath);

  return (
    <PublicPageShell>
      {/* Clean Centered Editorial Hero */}
      <section className="section-enter pt-6 pb-10 sm:pt-10 sm:pb-12 text-center">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <Icon className="h-3.5 w-3.5 text-[#B026FF]" />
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
              {isKm ? "សាកល្បងក្នុង Studio" : "Try in Studio"}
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

        {/* Seamless Switcher Across All 5 Audio Tools */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {AUDIO_TOOL_TABS.map((tab) => {
            const active = tab.slug === slug;
            return (
              <Link
                key={tab.slug}
                href={`/${tab.slug}`}
                className={`inline-flex h-8.5 items-center rounded-lg px-3.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#B026FF]/15 text-[#B026FF] border border-[#B026FF]/35"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {isKm ? tab.km : tab.en}
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section className="space-y-5">
        <div className="text-center max-w-2xl mx-auto space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B026FF]">
            {isKm ? "របៀបដំណើរការ" : "How It Works"}
          </p>
          <h2 className="fluid-h2 font-bold text-[var(--text-primary)]">
            {isKm ? "៣ ជំហានងាយៗក្នុង Studio" : "3 Simple Steps in Studio"}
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
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B026FF]">
            {isKm ? "ការប្រើប្រាស់ជាក់ស្តែង" : "Practical Use Cases"}
          </p>
          <h2 className="fluid-h2 font-bold text-[var(--text-primary)]">
            {isKm ? "សមស្របសម្រាប់សិល្បករ និងអ្នកបង្កើតមាតិកា" : "Built for real studio & creator workflows"}
          </h2>
        </div>

        <div className="cascade-drop grid gap-4 sm:grid-cols-2">
          {tool.useCases.map((uc) => (
            <div key={uc.titleEn} className="studio-panel flex items-start gap-3.5 rounded-xl p-5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#B026FF]" />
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

      {/* Tool FAQ */}
      <section className="mx-auto max-w-4xl space-y-4">
        <h2 className="text-center text-xl font-bold text-[var(--text-primary)]">
          {isKm ? "សំណួរញឹកញាប់" : "Frequently Asked Questions"}
        </h2>
        <div className="space-y-3">
          {tool.faqs.map((faq) => (
            <details key={faq.qEn} open className="studio-panel group rounded-xl p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-[var(--text-primary)]">
                <span>{isKm ? faq.qKm : faq.qEn}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-open:rotate-180 group-open:text-[#B026FF]" />
              </summary>
              <p className="mt-3 border-t border-[var(--border-subtle)] pt-3 text-sm leading-6 text-[var(--text-secondary)]">
                {isKm ? faq.aKm : faq.aEn}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Privacy & Closing CTA */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-6 py-12 text-center sm:px-12 space-y-4">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D896FF]">
          <ShieldCheck className="h-4 w-4" />
          <span>{isKm ? "ឯកសារអូឌីយ៉ូរបស់អ្នកត្រូវបានរក្សាជាឯកជន 100%" : "Your audio files remain 100% private"}</span>
        </div>
        <h2 className="fluid-cta-title font-bold text-[var(--text-primary)]">
          {isKm ? "ចាប់ផ្ដើមកែច្នៃអូឌីយ៉ូរបស់អ្នកឥឡូវនេះ" : "Start processing your audio in Studio"}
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
            <span>{isKm ? "អានឯកសារបច្ចេកទេស" : "Read Documentation"}</span>
          </Link>
        </div>
      </section>
    </PublicPageShell>
  );
}
