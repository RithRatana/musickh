"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioWaveform,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  FileText,
  Mic2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { useStudioHref } from "@/lib/use-site-urls";
import { useI18n } from "@/i18n/I18nProvider";

export type VoiceToolSlug =
  | "voice-cloning"
  | "voice-conversion"
  | "text-to-speech"
  | "voice-library";

interface VoiceToolSpec {
  slug: VoiceToolSlug;
  studioPath: string;
  icon: typeof Mic2;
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

const VOICE_TOOLS: Record<VoiceToolSlug, VoiceToolSpec> = {
  "voice-cloning": {
    slug: "voice-cloning",
    studioPath: "/voice-studio",
    icon: Mic2,
    badgeKm: "ស្ទូឌីយោសំឡេង · ក្លូនសំឡេងដោយការអនុញ្ញាត",
    badgeEn: "Voice Studio · Authorized Voice Cloning",
    titleKm: "បច្ចេកវិទ្យាក្លូនសំឡេងដោយផ្ដោតលើការយល់ព្រម",
    titleEn: "Consent-First Voice Cloning & Vocal Modeling",
    descKm:
      "បង្កើតម៉ូដែលសំឡេងផ្ទាល់ខ្លួនសម្រាប់សិល្បករ អ្នកអានព័ត៌មាន និងអ្នកបង្កើតមាតិកា ជាមួយការផ្ទៀងផ្ទាត់អត្តសញ្ញាណ និងការយល់ព្រមពីម្ចាស់សំឡេង 100%។",
    descEn:
      "Build custom vocal models for artists, narrators, and creators with mandatory identity verification and explicit voice-owner consent.",
    specs: [
      { labelKm: "គោលការណ៍សុវត្ថិភាព", labelEn: "Consent Policy", valueKm: "តម្រូវឱ្យមានការអនុញ្ញាត 100%", valueEn: "100% Verified Consent" },
      { labelKm: "ទិន្នន័យសំឡេងស្អាត", labelEn: "Recommended Input", valueKm: "Dry Vocal WAV / FLAC", valueEn: "Clean Dry WAV / FLAC" },
      { labelKm: "ភាពឯកជន", labelEn: "Model Access", valueKm: "ឯកជនតាមគណនីផ្ទាល់ខ្លួន", valueEn: "Private per Account" },
    ],
    steps: [
      {
        titleKm: "១. បញ្ជាក់ការយល់ព្រមម្ចាស់សំឡេង",
        titleEn: "1. Verify Voice-Owner Consent",
        descKm: "បញ្ជាក់ថាសំឡេងដែលបង្ហោះជាសំឡេងផ្ទាល់ខ្លួន ឬមានការអនុញ្ញាតជាលាយលក្ខណ៍អក្សរពីម្ចាស់សំឡេង។",
        descEn: "Confirm that the reference recording is your own voice or backed by written authorization.",
      },
      {
        titleKm: "២. បង្ហោះសំឡេងគំរូស្អាត",
        titleEn: "2. Upload Clean Vocal Samples",
        descKm: "ប្រើសំឡេងច្រៀង ឬសំឡេងនិយាយច្បាស់ គ្មានភ្លេងលាយ និងគ្មានសំឡេងរំខានផ្ទៃខាងក្រោយ។",
        descEn: "Provide dry, noise-free vocal recordings without background music or heavy reverb.",
      },
      {
        titleKm: "៣. ប្រើប្រាស់ក្នុង Studio ដោយសុវត្ថិភាព",
        titleEn: "3. Produce Safely in Studio",
        descKm: "ប្រើម៉ូដែលសំឡេងដែលបានអនុញ្ញាតសម្រាប់បង្កើត Demo ចម្រៀង ឬ Voiceover ក្នុងគណនីរបស់អ្នក។",
        descEn: "Use your authorized voice profile for song demos, harmonies, and narration inside Studio.",
      },
    ],
    useCases: [
      {
        titleKm: "បង្កើត Demo បទចម្រៀងរហ័ស",
        titleEn: "Rapid Artist Vocal Demos",
        descKm: "សិល្បករអាចសាកល្បងសំនៀងបទថ្មីៗដោយសំឡេងផ្ទាល់ខ្លួនមុនចូលបន្ទប់ថតពិត។",
        descEn: "Test new melodies and lyrics in your own vocal timbre before booking studio time.",
      },
      {
        titleKm: "សំឡេងអានមាតិកា & វីដេអូអប់រំ",
        titleEn: "Educational & Creator Narration",
        descKm: "រក្សាសំឡេងអានឱ្យស្មើគ្នាសម្រាប់មេរៀន YouTube និងឯកសារបង្រៀន។",
        descEn: "Maintain consistent brand narration across tutorials, courses, and explainer videos.",
      },
      {
        titleKm: "សហការជាមួយអ្នកនិពន្ធបទ",
        titleEn: "Songwriter Collaboration",
        descKm: "អនុញ្ញាតឱ្យផលិតករសាកល្បងរៀបចំភ្លេងជាមួយសំឡេងដែលមានការអនុញ្ញាត។",
        descEn: "Let authorized collaborators audition arrangements while preserving vocal ownership.",
      },
      {
        titleKm: "ការការពារ និង Audit Trail",
        titleEn: "Audit-Logged Protection",
        descKm: "គ្រប់ការប្រើប្រាស់ម៉ូដែលសំឡេងត្រូវបានកត់ត្រាដើម្បីការពារការក្លែងបន្លំ។",
        descEn: "Every vocal model action is tracked to prevent misuse or unauthorized impersonation.",
      },
    ],
    faqs: [
      {
        qKm: "តើខ្ញុំអាចក្លូនសំឡេងអ្នកដទៃដោយគ្មានការអនុញ្ញាតបានទេ?",
        qEn: "Can I clone another person's voice without permission?",
        aKm: "មិនបានទេ។ MusicKH AI ហាមឃាត់ដាច់ខាតការក្លូនសំឡេងដោយគ្មានការយល់ព្រមពីម្ចាស់សំឡេង។",
        aEn: "No. MusicKH AI strictly prohibits cloning any voice without explicit voice-owner consent.",
      },
    ],
  },
  "voice-conversion": {
    slug: "voice-conversion",
    studioPath: "/voice-conversion",
    icon: AudioWaveform,
    badgeKm: "ស្ទូឌីយោសំឡេង · បម្លែងសំឡេង RVC v2",
    badgeEn: "Voice Studio · RVC v2 Voice Conversion",
    titleKm: "បម្លែងសំឡេងច្រៀងដោយ RVC យ៉ាងច្បាស់ និងធម្មជាតិ",
    titleEn: "Transform Vocals Naturally with Authorized RVC v2",
    descKm:
      "បម្លែងសំឡេងច្រៀងដើមទៅជាសំនៀងម៉ូដែលសំឡេងដែលមានការអនុញ្ញាត ដោយរក្សាអារម្មណ៍ ចង្វាក់ និងសំឡេងរំញ័រ (Vibrato) ដើមយ៉ាងពេញលេញ។",
    descEn:
      "Convert singing vocals into authorized RVC voice models while preserving original emotion, phrasing, timing, and vibrato.",
    specs: [
      { labelKm: "ម៉ាស៊ីន AI", labelEn: "Voice Engine", valueKm: "RVC v2 Neural Conversion", valueEn: "RVC v2 Neural Conversion" },
      { labelKm: "ការកែ Pitch", labelEn: "Pitch Control", valueKm: "-12 ដល់ +12 Semitones", valueEn: "-12 to +12 Semitones" },
      { labelKm: "ទម្រង់ Input", labelEn: "Input Audio", valueKm: "Dry Vocal WAV / MP3 / FLAC", valueEn: "Dry Vocal WAV / MP3 / FLAC" },
    ],
    steps: [
      {
        titleKm: "១. ត្រៀមសំឡេងច្រៀងស្អាត (Dry Vocal)",
        titleEn: "1. Prepare a Dry Vocal Track",
        descKm: "បង្ហោះសំឡេងច្រៀងគ្មានភ្លេងលាយ (ឬប្រើ Vocal Separation មុនសិនបើជាបទពេញ)។",
        descEn: "Upload a clean vocal recording (or run Vocal Separation first if starting from a full song).",
      },
      {
        titleKm: "២. ជ្រើសរើសម៉ូដែលសំឡេង & Pitch",
        titleEn: "2. Select Voice Model & Pitch",
        descKm: "ជ្រើសម៉ូដែលសំឡេងដែលមានការអនុញ្ញាត និងកំណត់ Pitch (0, +12 ឬ -12) ឱ្យត្រូវកម្រិត។",
        descEn: "Pick an authorized voice model and tune Pitch Shift (0 same range, +12 male→female, -12 female→male).",
      },
      {
        titleKm: "៣. បម្លែង និងទាញយក WAV",
        titleEn: "3. Convert & Export WAV",
        descKm: "ដំណើរការ RVC ក្នុង Studio Queue រួចស្តាប់ផ្ទាល់ និងទាញយកឯកសារ WAV គុណភាពខ្ពស់។",
        descEn: "Run conversion in the Studio queue, preview immediately, and export studio-grade WAV.",
      },
    ],
    useCases: [
      {
        titleKm: "បង្កើត Guide Vocal សម្រាប់បទថ្មី",
        titleEn: "Producer Guide Vocals",
        descKm: "អ្នកនិពន្ធអាចច្រៀង Demo ដោយខ្លួនឯង រួចបម្លែងជាសំឡេងប្រុស ឬស្រីដើម្បីស្តាប់សាកល្បង។",
        descEn: "Sing a rough guide vocal yourself and audition how it sounds in a different vocal range.",
      },
      {
        titleKm: "បង្កើតសំឡេង Backing & Harmony",
        titleEn: "Backing Vocals & Harmonies",
        descKm: "បង្កើតស្រទាប់សំឡេងបន្ទរ (Harmony layers) ដើម្បីឱ្យ Chorus មានទម្ងន់ និងពិរោះជាងមុន។",
        descEn: "Layer complementary vocal timbres for fuller choruses and rich studio harmonies.",
      },
      {
        titleKm: "Authorized Song Covers",
        titleEn: "Authorized Vocal Covers",
        descKm: "សាកល្បងបទ Cover ដោយប្រើម៉ូដែលសំឡេងដែលមានការអនុញ្ញាតត្រឹមត្រូវ។",
        descEn: "Explore creative covers strictly with consented, authorized voice models.",
      },
      {
        titleKm: "រក្សាអារម្មណ៍ច្រៀងដើម 100%",
        titleEn: "Preserves Human Expression",
        descKm: "ខុសពី TTS ធម្មតា RVC រក្សាទឹកដម ដង្ហើម និងមនោសញ្ចេតនានៃការច្រៀងដើម។",
        descEn: "Unlike basic TTS, RVC preserves your exact breath, timing, vibrato, and vocal emotion.",
      },
    ],
    faqs: [
      {
        qKm: "ហេតុអ្វីត្រូវប្រើ Dry Vocal មុនបម្លែង RVC?",
        qEn: "Why should I use a dry vocal before running RVC?",
        aKm: "ព្រោះភ្លេងលាយ ឬ Echo ខ្លាំងអាចរំខានការចាប់ Pitch របស់ AI ធ្វើឱ្យសំឡេងចុងក្រោយមិនសូវច្បាស់។",
        aEn: "Background music or heavy reverb interferes with pitch tracking; dry vocals always sound cleanest.",
      },
    ],
  },
  "text-to-speech": {
    slug: "text-to-speech",
    studioPath: "/voice-studio",
    icon: FileText,
    badgeKm: "ស្ទូឌីយោសំឡេង · បម្លែងអត្ថបទជាសំឡេង",
    badgeEn: "Voice Studio · Text to Speech",
    titleKm: "បម្លែងអត្ថបទទៅជាសំឡេងនិយាយធម្មជាតិ",
    titleEn: "Turn Scripts into Clear, Natural Speech Audio",
    descKm:
      "បង្កើតសំឡេងអានសម្រាប់វីដេអូ YouTube, ការណែនាំផលិតផល, Podcast និងមាតិកាអប់រំ ជាមួយការគ្រប់គ្រងល្បឿន និងសំឡេងច្បាស់ល្អ។",
    descEn:
      "Generate crisp spoken narration for explainers, educational videos, podcasts, and voiceover drafts inside MusicKH AI Studio.",
    specs: [
      { labelKm: "ការប្រើប្រាស់", labelEn: "Primary Use", valueKm: "Narration · Videos · Guides", valueEn: "Narration · Videos · Guides" },
      { labelKm: "គុណភាពអូឌីយ៉ូ", labelEn: "Audio Clarity", valueKm: "Clean Studio Speech", valueEn: "Clean Studio Speech" },
      { labelKm: "សុវត្ថិភាព", labelEn: "Safeguards", valueKm: "ម៉ូដែលសំឡេងមានការអនុញ្ញាត", valueEn: "Authorized Voice Profiles" },
    ],
    steps: [
      {
        titleKm: "១. សរសេរ ឬបិទភ្ជាប់អត្ថបទ",
        titleEn: "1. Enter Your Script",
        descKm: "បញ្ចូលអត្ថបទដែលចង់ឱ្យអាន ដោយប្រើសញ្ញាវណ្ណយុត្តិ និងដកឃ្លាឱ្យច្បាស់លាស់។",
        descEn: "Paste your script with clear punctuation and natural pauses for smooth pacing.",
      },
      {
        titleKm: "២. ជ្រើសរើសសំឡេង និងល្បឿន",
        titleEn: "2. Pick Voice & Pacing",
        descKm: "ជ្រើសរើសសំឡេងអានដែលសមស្របនឹងប្រភេទមាតិការបស់អ្នកនៅក្នុង Voice Studio។",
        descEn: "Choose a voice profile and speaking cadence suited to your content format.",
      },
      {
        titleKm: "៣. បង្កើត និងទាញយកអូឌីយ៉ូ",
        titleEn: "3. Synthesize & Export",
        descKm: "ស្តាប់ផ្ទៀងផ្ទាត់ ហើយទាញយកជា WAV ឬ MP3 ដើម្បីដាក់ក្នុងវីដេអូភ្លាមៗ។",
        descEn: "Preview the synthesized narration and download WAV or MP3 for your video timeline.",
      },
    ],
    useCases: [
      {
        titleKm: "សំឡេងអានវីដេអូ YouTube & TikTok",
        titleEn: "YouTube & Short-Form Narration",
        descKm: "បង្កើតសំឡេងអានរហ័សសម្រាប់វីដេអូព័ត៌មាន និងការពិនិត្យផលិតផល។",
        descEn: "Produce crisp voiceovers for explainers, reviews, and short-form social clips.",
      },
      {
        titleKm: "មាតិកាអប់រំ និង E-Learning",
        titleEn: "E-Learning & Course Modules",
        descKm: "ប្រែក្លាយឯកសារបង្រៀនជាសំឡេងអានងាយស្តាប់សម្រាប់សិស្សនិស្សិត។",
        descEn: "Turn written lesson guides into accessible audio modules for learners.",
      },
      {
        titleKm: "សំឡេងណែនាំក្នុងកម្មវិធី",
        titleEn: "Product Walkthroughs & Demos",
        descKm: "បន្ថែមសំឡេងពន្យល់ច្បាស់លាស់ក្នុងវីដេអូបង្ហាញផលិតផល ឬកម្មវិធី។",
        descEn: "Add polished voice guidance to software walkthroughs and onboarding videos.",
      },
      {
        titleKm: "ផ្សំជាមួយ Audio Enhancer",
        titleEn: "Studio Audio Polish",
        descKm: "អាចយកសំឡេងទៅកាត់ត និងបម្លែងទម្រង់បន្តភ្លាមៗក្នុង Studio តែមួយ។",
        descEn: "Trim, normalize, and convert narration seamlessly inside the same workspace.",
      },
    ],
    faqs: [
      {
        qKm: "តើ Text-to-Speech និង RVC Voice Conversion ខុសគ្នាដូចម្តេច?",
        qEn: "How is Text-to-Speech different from RVC Voice Conversion?",
        aKm: "TTS បម្លែងអក្សរទៅជាសំឡេងនិយាយ ចំណែក RVC បម្លែងសំឡេងច្រៀងពិតទៅជាសំនៀងម៉ូដែលសំឡេងមួយទៀត។",
        aEn: "TTS generates speech from written text, while RVC transforms an existing vocal recording into another vocal timbre.",
      },
    ],
  },
  "voice-library": {
    slug: "voice-library",
    studioPath: "/voice-studio/models",
    icon: BookOpen,
    badgeKm: "ស្ទូឌីយោសំឡេង · បណ្ណាល័យសំឡេង",
    badgeEn: "Voice Studio · Voice Library",
    titleKm: "បណ្ណាល័យម៉ូដែលសំឡេងដែលមានការអនុញ្ញាត",
    titleEn: "Explore Authorized Vocal Models in Voice Library",
    descKm:
      "ស្វែងរក និងគ្រប់គ្រងម៉ូដែលសំឡេង RVC ដែលបានផ្ទៀងផ្ទាត់សុវត្ថិភាព និងការយល់ព្រម ដើម្បីប្រើប្រាស់ក្នុងគម្រោងតន្ត្រីរបស់អ្នក។",
    descEn:
      "Browse verified, consent-backed RVC vocal models ready for authorized singing conversion and studio demos.",
    specs: [
      { labelKm: "ការផ្ទៀងផ្ទាត់", labelEn: "Verification", valueKm: "ត្រួតពិនិត្យដោយ Admin", valueEn: "Admin-Verified Catalog" },
      { labelKm: "ប្រភេទម៉ូដែល", labelEn: "Model Standard", valueKm: "RVC v2 Vocal Models", valueEn: "RVC v2 Vocal Models" },
      { labelKm: "ការប្រើប្រាស់", labelEn: "Integration", valueKm: "ភ្ជាប់ផ្ទាល់ជាមួយ Studio", valueEn: "Direct Studio Integration" },
    ],
    steps: [
      {
        titleKm: "១. ចូលមើលបណ្ណាល័យក្នុង Studio",
        titleEn: "1. Browse Models in Studio",
        descKm: "បើក Voice Library ក្នុង Studio ដើម្បីមើលម៉ូដែលសំឡេងដែលកំពុងបើកដំណើរការ។",
        descEn: "Open Voice Library inside Studio to inspect active, authorized voice models.",
      },
      {
        titleKm: "២. ពិនិត្យលក្ខណៈសំឡេង",
        titleEn: "2. Review Vocal Profile",
        descKm: "ពិនិត្យប្រភេទសំឡេង (ប្រុស/ស្រី) និងការណែនាំ Pitch Shift ដែលសមស្រប។",
        descEn: "Check vocal range metadata and recommended pitch shift settings.",
      },
      {
        titleKm: "៣. ជ្រើសប្រើក្នុង Voice Conversion",
        titleEn: "3. Launch in Voice Conversion",
        descKm: "ចុចជ្រើសម៉ូដែលណាមួយដើម្បីយកទៅបម្លែងសំឡេងច្រៀងរបស់អ្នកភ្លាមៗ។",
        descEn: "Select any authorized model to launch directly into RVC Voice Conversion.",
      },
    ],
    useCases: [
      {
        titleKm: "ជម្រើសសំឡេងចម្រុះសម្រាប់ផលិតករ",
        titleEn: "Curated Roster for Producers",
        descKm: "ងាយស្រួលជ្រើសសំឡេងដែលស៊ីគ្នានឹងប្រភេទបទ Pop, Ballad ឬ Acoustic។",
        descEn: "Quickly match vocal timbres to Pop, Ballad, Acoustic, or Fusion arrangements.",
      },
      {
        titleKm: "ភាពច្បាស់លាស់នៃសិទ្ធិប្រើប្រាស់",
        titleEn: "Clear Licensing & Consent",
        descKm: "រាល់ម៉ូដែលក្នុងបណ្ណាល័យត្រូវបានត្រួតពិនិត្យសិទ្ធិ និងការយល់ព្រមមុនដាក់ឱ្យប្រើ។",
        descEn: "Every catalog model is reviewed for authorization before becoming active in Studio.",
      },
      {
        titleKm: "ដៃគូសិល្បករ (Voice Partners)",
        titleEn: "Artist Voice Partnerships",
        descKm: "សិល្បករដែលចង់ដាក់ម៉ូដែលសំឡេងផ្លូវការអាចទាក់ទងមកក្រុមការងារ MusicKH AI។",
        descEn: "Artists interested in hosting an official voice model can partner with our team.",
      },
      {
        titleKm: "អាប់ដេតគុណភាពជាបន្តបន្ទាប់",
        titleEn: "Continuously Refined Models",
        descKm: "ក្រុមការងារធ្វើបច្ចុប្បន្នភាព និងត្រួតពិនិត្យគុណភាពសំឡេងជាប្រចាំ។",
        descEn: "Models are monitored for clarity, pitch stability, and natural pronunciation.",
      },
    ],
    faqs: [
      {
        qKm: "តើខ្ញុំអាចស្នើបន្ថែមម៉ូដែលសំឡេងផ្ទាល់ខ្លួនចូលបណ្ណាល័យបានទេ?",
        qEn: "Can I request to onboard my own authorized voice model?",
        aKm: "បាន។ សូមទាក់ទងមក support@rithratana.com ដើម្បីផ្ទៀងផ្ទាត់អត្តសញ្ញាណ និងការយល់ព្រមជាផ្លូវការ។",
        aEn: "Yes. Contact support@rithratana.com to complete identity and consent verification.",
      },
    ],
  },
};

const VOICE_TOOL_TABS: Array<{ slug: VoiceToolSlug; km: string; en: string }> = [
  { slug: "voice-cloning", km: "ក្លូនសំឡេង", en: "Voice Cloning" },
  { slug: "voice-conversion", km: "បម្លែងសំឡេង RVC", en: "Voice Conversion" },
  { slug: "text-to-speech", km: "អត្ថបទជាសំឡេង", en: "Text to Speech" },
  { slug: "voice-library", km: "បណ្ណាល័យសំឡេង", en: "Voice Library" },
];

export function VoiceToolLandingView({ slug }: { slug: VoiceToolSlug }) {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const tool = VOICE_TOOLS[slug];
  const Icon = tool.icon;
  const studioHref = useStudioHref(tool.studioPath);

  return (
    <PublicPageShell>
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

        {/* Seamless Switcher Across All 4 Voice Tools */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {VOICE_TOOL_TABS.map((tab) => {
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

      {/* Consent & Safeguards Banner */}
      <section className="studio-panel rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 border-emerald-500/25">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            {isKm ? "គោលការណ៍សុវត្ថិភាព និងការយល់ព្រមពីម្ចាស់សំឡេង" : "Mandatory Voice-Owner Consent Safeguards"}
          </h2>
          <p className="text-xs leading-6 text-[var(--text-secondary)]">
            {isKm
              ? "គ្រប់ឧបករណ៍សំឡេងរបស់ MusicKH AI តម្រូវឱ្យមានការអនុញ្ញាតពីម្ចាស់សំឡេង។ សូមកុំប្រើប្រាស់សំឡេងបុគ្គលណាម្នាក់ដោយគ្មានការយល់ព្រម។"
              : "All MusicKH AI voice workflows enforce voice-owner authorization. Never use or impersonate someone else's voice without consent."}
          </p>
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section className="space-y-5">
        <div className="text-center max-w-2xl mx-auto space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#EC168C]">
            {isKm ? "របៀបដំណើរការ" : "How It Works"}
          </p>
          <h2 className="fluid-h2 font-bold text-[var(--text-primary)]">
            {isKm ? "៣ ជំហានងាយៗក្នុង Voice Studio" : "3 Simple Steps in Voice Studio"}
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
            {isKm ? "សមស្របសម្រាប់សិល្បករ និងផលិតករសម័យថ្មី" : "Built for artists, producers & creators"}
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
                <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-open:rotate-180 group-open:text-[#EC168C]" />
              </summary>
              <p className="mt-3 border-t border-[var(--border-subtle)] pt-3 text-sm leading-6 text-[var(--text-secondary)]">
                {isKm ? faq.aKm : faq.aEn}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-6 py-12 text-center sm:px-12 space-y-4">
        <h2 className="fluid-cta-title font-bold text-[var(--text-primary)]">
          {isKm ? "ត្រៀមសាកល្បងស្ទូឌីយោសំឡេងហើយឬនៅ?" : "Ready to explore Voice Studio?"}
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
            href="/copyright"
            className="btn-secondary inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
          >
            <span>{isKm ? "គោលការណ៍សិទ្ធិអ្នកនិពន្ធ" : "Copyright & Consent Policy"}</span>
          </Link>
        </div>
      </section>
    </PublicPageShell>
  );
}
