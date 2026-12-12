"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import styles from "./HomepageFaq.module.css";

type FaqCategoryId =
  | "all"
  | "general"
  | "ai-music-generation"
  | "ai-voice-audio"
  | "credits-account"
  | "copyright-usage"
  | "support";

interface FaqCategory {
  id: FaqCategoryId;
  labelKm: string;
  labelEn: string;
}

interface FaqItem {
  id: string;
  category: Exclude<FaqCategoryId, "all">;
  qKm: string;
  qEn: string;
  aKm: string;
  aEn: string;
}

const FAQ_CATEGORIES: FaqCategory[] = [
  { id: "all", labelKm: "ទាំងអស់", labelEn: "All" },
  { id: "general", labelKm: "ទូទៅ", labelEn: "General" },
  { id: "ai-music-generation", labelKm: "ការបង្កើតបទចម្រៀង AI", labelEn: "AI Music Generation" },
  { id: "ai-voice-audio", labelKm: "សំឡេង AI និងអូឌីយ៉ូ", labelEn: "AI Voice & Audio" },
  { id: "credits-account", labelKm: "ក្រេឌីត និងគណនី", labelEn: "Credits & Account" },
  { id: "copyright-usage", labelKm: "កម្មសិទ្ធិបញ្ញា និងការប្រើប្រាស់", labelEn: "Copyright & Usage" },
  { id: "support", labelKm: "ជំនួយ", labelEn: "Support" },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "what-is-musickh-ai",
    category: "general",
    qKm: "តើ MusicKH AI ជាអ្វី?",
    qEn: "What is MusicKH AI?",
    aKm: "MusicKH AI គឺជាវេទិកាបង្កើតតន្ត្រី AI, ស្ទូឌីយោបម្លែងសំឡេង RVC ដែលមានការអនុញ្ញាត និងឧបករណ៍កែច្នៃអូឌីយ៉ូ (បង្កើតបទចម្រៀង, បំបែកសំឡេង, បង្កើតភ្លេងសុទ្ធ, Remix និង Mastering) ដែលភ្ជាប់ពីគេហទំព័រសាធារណៈទៅកាន់ Studio។",
    aEn: "MusicKH AI is a bilingual AI music creation, authorized RVC voice conversion, and studio audio processing platform featuring Song Generation, Vocal Separation, Instrumental Generation, Remix & Extend, and AI Mixing & Mastering.",
  },
  {
    id: "how-to-get-started",
    category: "general",
    qKm: "តើខ្ញុំចាប់ផ្តើមប្រើប្រាស់ដោយរបៀបណា?",
    qEn: "How do I get started?",
    aKm: "អ្នកអាចស្វែងយល់ និងស្ដាប់គំរូតន្ត្រីលើទំព័រ Explore ដោយមិនបាច់ចូលគណនី។ ដើម្បីបង្កើតបទចម្រៀង ឬដំណើរការ GPU Audio ក្នុង Studio សូមចុះឈ្មោះគណនី (/register) និងរង់ចាំការអនុម័តគណនីរបស់អ្នក។",
    aEn: "You can browse public pages and style previews on Explore without signing in. To generate songs or run GPU audio jobs in Studio, register an account (/register) and sign in once your account is approved.",
  },
  {
    id: "how-to-generate-song",
    category: "ai-music-generation",
    qKm: "តើខ្ញុំបង្កើតបទចម្រៀងដោយរបៀបណា?",
    qEn: "How do I generate a song?",
    aKm: "ចូលទៅកាន់ Song Generator ក្នុង AI Studio រួចបញ្ចូលការពិពណ៌នាអំពីស្ទីលតន្ត្រី អារម្មណ៍ ឬទំនុកច្រៀង បន្ទាប់មកដាក់ស្នើការងារ។ ប្រព័ន្ធនឹងដំណើរការនៅលើ Worker ហើយបង្ហាញលទ្ធផលក្នុងបណ្ណាល័យរបស់អ្នក។",
    aEn: "Open Song Generator in AI Studio, enter your style prompt, mood, or lyrics, and submit the job. Workers process the track asynchronously and save the finished audio to your Studio library.",
  },
  {
    id: "create-khmer-music",
    category: "ai-music-generation",
    qKm: "តើខ្ញុំអាចបង្កើតបទចម្រៀងខ្មែរបានទេ?",
    qEn: "Can I create Khmer music?",
    aKm: "បាន។ MusicKH AI គាំទ្រទាំងចំណុចប្រទាក់ភាសាខ្មែរ និងអង់គ្លេស រួមទាំងទំនុកច្រៀងខ្មែរ និងរចនាប័ទ្មតន្ត្រីខ្មែរ និងសម័យ។",
    aEn: "Yes. MusicKH AI supports bilingual Khmer and English interfaces, Khmer lyrics input in Lyrics Studio, and both traditional Khmer and modern music style workflows.",
  },
  {
    id: "use-ai-cover-voice-conversion",
    category: "ai-voice-audio",
    qKm: "តើខ្ញុំប្រើ AI Cover និង Voice Conversion ដោយរបៀបណា?",
    qEn: "How do I use AI Cover and Voice Conversion?",
    aKm: "បង្ហោះឯកសារសំឡេងស្អាតគ្មានភ្លេង (WAV, MP3, FLAC ឬ M4A ទំហំអតិបរមា 50MB) ចូលក្នុង Voice Conversion ជ្រើសរើសគំរូសំឡេងដែលមានការអនុញ្ញាត និងកំណត់ Pitch Shift (0 សម្រាប់ភេទដូចគ្នា, +12 ពីប្រុសទៅស្រី, -12 ពីស្រីទៅស្រីប្រុស)។",
    aEn: "Upload a dry vocal file (WAV, MP3, FLAC, or M4A up to 50MB) in Voice Conversion, select an authorized voice model, and adjust Pitch Shift (0 for same range, +12 male to female, or -12 female to male) before running conversion.",
  },
  {
    id: "separate-vocals-instrumental",
    category: "ai-voice-audio",
    qKm: "តើខ្ញុំអាចបំបែកសំឡេងច្រៀង និងភ្លេងសុទ្ធបានទេ?",
    qEn: "Can I separate vocals and instrumental?",
    aKm: "បាន។ ឧបករណ៍ Vocal Separation ប្រើម៉ាស៊ីន Demucs ដើម្បីបំបែកជា 2-Stem (Vocals + Instrumental) ឬ 4-Stem (Vocals, Drums, Bass, Other)។",
    aEn: "Yes. Vocal Separation uses the Demucs engine in Studio to split audio into 2 stems (Vocals + Instrumental) or 4 stems (Vocals, Drums, Bass, Other).",
  },
  {
    id: "how-credits-work",
    category: "credits-account",
    qKm: "តើក្រេឌីតដំណើរការយ៉ាងដូចម្តេច?",
    qEn: "How do credits work?",
    aKm: "ក្រេឌីតត្រូវបានប្រើសម្រាប់ការងារបង្កើត AI និងដំណើរការអូឌីយ៉ូក្នុង Studio។ ប្រសិនបើការងារណាមួយបរាជ័យ ឬត្រូវបានបោះបង់មុនចប់ ប្រព័ន្ធនឹងបង្វិលក្រេឌីតចូលគណនីរបស់អ្នកវិញដោយស្វ័យប្រវត្តិ។",
    aEn: "Credits are used for AI generation and audio processing jobs in Studio. If a job fails or is cancelled before completion, credits are automatically refunded to your account ledger.",
  },
  {
    id: "manage-my-account",
    category: "credits-account",
    qKm: "តើខ្ញុំគ្រប់គ្រងគណនីរបស់ខ្ញុំដោយរបៀបណា?",
    qEn: "How do I manage my account?",
    aKm: "ក្រោយពេលចូលគណនី អ្នកអាចពិនិត្យព័ត៌មានផ្ទាល់ខ្លួន សមតុល្យក្រេឌីត និងការកំណត់ភាសា ឬសំឡេងនៅក្នុងទំព័រ Profile (/profile), Credits (/credits) និង Settings (/settings)។",
    aEn: "Once signed in, you can review your account details, credit balance, and language or audio preferences from Profile (/profile), Credits (/credits), and Settings (/settings).",
  },
  {
    id: "commercial-usage",
    category: "copyright-usage",
    qKm: "តើខ្ញុំអាចប្រើប្រាស់បទចម្រៀងដែលបានបង្កើតសម្រាប់ពាណិជ្ជកម្មបានទេ?",
    qEn: "Can I use generated music commercially?",
    aKm: "សិទ្ធិប្រើប្រាស់អាស្រ័យលើអាជ្ញាបណ្ណរបស់គំរូ AI នីមួយៗ និងការអនុញ្ញាតពីម្ចាស់សំឡេង។ គំរូសំឡេងមរតកខ្មែរត្រូវបានការពារ ហើយ MusicKH AI មិនផ្ដល់សិទ្ធិពាណិជ្ជកម្មដោយគ្មានកំណត់ឡើយ។",
    aEn: "Usage rights depend on each AI model's license and voice-owner authorization. Protected Khmer heritage voice models are restricted, and MusicKH AI does not grant unrestricted commercial rights.",
  },
  {
    id: "who-owns-generated-music",
    category: "copyright-usage",
    qKm: "តើអ្នកណាជាម្ចាស់បទចម្រៀងដែលបានបង្កើត?",
    qEn: "Who owns the generated music?",
    aKm: "បទចម្រៀង និងឯកសារដែលអ្នកបង្កើតត្រូវបានរក្សាទុកជាឯកជនក្នុង Music Library របស់គណនីអ្នក ដោយគោរពតាមលក្ខខណ្ឌសេវាកម្ម និងកម្មសិទ្ធិបញ្ញា (/copyright) និងការហាមឃាត់ការក្លូនសំឡេងគ្មានការអនុញ្ញាត។",
    aEn: "Tracks you generate stay private in your Studio Music Library, subject to platform Terms and Copyright policies (/copyright) and strict rules prohibiting unauthorized voice cloning or likeness use.",
  },
  {
    id: "why-generation-failed",
    category: "support",
    qKm: "ហេតុអ្វីបានជាការបង្កើតបទចម្រៀងរបស់ខ្ញុំបរាជ័យ?",
    qEn: "Why did my generation fail?",
    aKm: "ការបរាជ័យអាចកើតឡើងដោយសារទម្រង់ឯកសារមិនត្រឹមត្រូវ ទំហំលើស 50MB គណនីមិនទាន់បានអនុម័ត ឬការរំខានបណ្តោះអាសន្ននៅលើ Worker។ សូមពិនិត្យទម្រង់ឯកសារ ហើយសាកល្បងម្ដងទៀត ដោយក្រេឌីតនឹងត្រូវបង្វិលសងដោយស្វ័យប្រវត្តិ។",
    aEn: "Failures typically happen due to unsupported audio formats, files over 50MB, unapproved account status, or temporary worker timeouts. Verify your input format and retry; credits from failed jobs are automatically refunded.",
  },
  {
    id: "how-contact-support",
    category: "support",
    qKm: "តើខ្ញុំអាចទាក់ទងក្រុមការងារជំនួយដោយរបៀបណា?",
    qEn: "How can I contact support?",
    aKm: "អ្នកអាចទាក់ទងក្រុមការងារជំនួយតាមរយៈទំព័រ Contact Support (/help/contact), មជ្ឈមណ្ឌលជំនួយ (/help) ឬផ្ញើអ៊ីមែលមកកាន់ support@rithratana.com។",
    aEn: "You can reach our support team through Contact Support (/help/contact), browse the Help Center (/help), or email support@rithratana.com.",
  },
];

export function HomepageFaq({ isKm }: { isKm: boolean }) {
  const [selectedCategory, setSelectedCategory] = useState<FaqCategoryId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (selectedCategory !== "all" && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.qEn.toLowerCase().includes(q) ||
        item.qKm.toLowerCase().includes(q) ||
        item.aEn.toLowerCase().includes(q) ||
        item.aKm.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, searchQuery]);

  const categoryLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of FAQ_CATEGORIES) {
      map.set(cat.id, isKm ? cat.labelKm : cat.labelEn);
    }
    return map;
  }, [isKm]);

  return (
    <section id="faq" className={styles.section} aria-labelledby="homepage-faq-heading">
      <div className={styles.header}>
        <p className={styles.eyebrow}>FAQ</p>
        <h2 id="homepage-faq-heading" className={styles.title}>
          {isKm ? "សំណួរញឹកញាប់" : "Frequently Asked Questions"}
        </h2>
        <p className={styles.desc}>
          {isKm
            ? "ស្វែងរកចម្លើយរហ័សអំពីការបង្កើតតន្ត្រី AI, ការបម្លែងសំឡេង, ក្រេឌីត, កម្មសិទ្ធិបញ្ញា និងជំនួយបច្ចេកទេស។"
            : "Find quick answers about AI music generation, voice conversion, credits, copyright, and platform support."}
        </p>
      </div>

      <div className={styles.controls}>
        <div className={styles.searchWrap}>
          <Search className={styles.searchIcon} aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isKm ? "ស្វែងរកសំណួរ..." : "Search questions..."}
            aria-label={isKm ? "ស្វែងរកសំណួរញឹកញាប់" : "Search frequently asked questions"}
            className={styles.searchInput}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label={isKm ? "សម្អាតការស្វែងរក" : "Clear search"}
              className={styles.clearButton}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div
          className={styles.categories}
          role="tablist"
          aria-label={isKm ? "ប្រភេទសំណួរ" : "FAQ categories"}
        >
          {FAQ_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat.id)}
                className={`${styles.categoryBtn} ${active ? styles.categoryBtnActive : ""}`}
              >
                {isKm ? cat.labelKm : cat.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.list}>
        {filteredItems.length === 0 ? (
          <div className={styles.emptyState}>
            {isKm
              ? "មិនមានសំណួរដែលត្រូវនឹងពាក្យស្វែងរករបស់អ្នកទេ។"
              : "No matching questions found for your search."}
          </div>
        ) : (
          filteredItems.map((item) => {
            const isOpen = openId === item.id;
            const panelId = `homepage-faq-panel-${item.id}`;
            const btnId = `homepage-faq-btn-${item.id}`;
            return (
              <div key={item.id} className={styles.item}>
                <button
                  id={btnId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className={styles.trigger}
                >
                  <span className={styles.triggerContent}>
                    <span className={styles.categoryTag}>
                      {categoryLabelMap.get(item.category)}
                    </span>
                    <span className={styles.questionText}>
                      {isKm ? item.qKm : item.qEn}
                    </span>
                  </span>
                  <ChevronDown
                    className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ""}`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div id={panelId} role="region" aria-labelledby={btnId} className={styles.answer}>
                    {isKm ? item.aKm : item.aEn}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
