export interface LocalizedTitle {
  en: string;
  km: string;
}

const STUDIO_ROUTE_TITLES: Record<string, LocalizedTitle> = {
  "/": { en: "Studio Home", km: "ទំព័រដើមស្ទូឌីយោ" },
  "/dashboard": { en: "Dashboard", km: "ផ្ទាំងគ្រប់គ្រង" },
  "/ai-music": { en: "AI Music", km: "បង្កើតតន្ត្រី AI" },
  "/ai-song-cover": { en: "AI Song Cover", km: "បំប្លែងចម្រៀង AI" },
  "/ai-lyrics": { en: "AI Lyrics", km: "ទំនុកច្រៀង AI" },
  "/ai-video": { en: "AI Video", km: "បង្កើតវីដេអូ AI" },
  "/stem-splitter": { en: "Stem Splitter", km: "បំបែកសំឡេងច្រៀង" },
  "/mix-master": { en: "Mix & Master", km: "លាយ និងសម្រួលសំឡេង" },
  "/bpm-key": { en: "BPM & Key", km: "ចង្វាក់ និងតុងភ្លេង" },
  "/pitch-speed": { en: "Pitch & Speed", km: "កម្ពស់សំឡេង និងល្បឿន" },
  "/audio-converter": { en: "Audio Converter", km: "បម្លែងឯកសារសំឡេង" },
  "/music-studio": { en: "Music Studio", km: "ស្ទូឌីយោផលិតតន្ត្រី" },
  "/music-generator": { en: "Music Studio", km: "ស្ទូឌីយោផលិតតន្ត្រី" },
  "/ai-music-generator": { en: "AI Music Generator", km: "បង្កើតតន្ត្រី AI" },
  "/create": { en: "AI Music Generator", km: "បង្កើតតន្ត្រី AI" },
  "/dashboard/lyrics-studio": { en: "Lyrics Studio", km: "ស្ទូឌីយោទំនុកច្រៀង" },
  "/lyrics-studio": { en: "Lyrics Studio", km: "ស្ទូឌីយោទំនុកច្រៀង" },
  "/dashboard/voice-conversion": { en: "Conversion Studio", km: "ស្ទូឌីយោបំប្លែងចម្រៀង" },
  "/conversion-studio": { en: "Conversion Studio", km: "ស្ទូឌីយោបំប្លែងចម្រៀង" },
  "/voice-conversion": { en: "Conversion Studio", km: "ស្ទូឌីយោបំប្លែងចម្រៀង" },
  "/dashboard/voice-studio": { en: "Voice Studio", km: "ស្ទូឌីយោសំឡេង" },
  "/dashboard/cover-art-studio": { en: "Cover Art Studio", km: "ស្ទូឌីយោគម្របបទ" },
  "/cover-art-studio": { en: "Cover Art Studio", km: "ស្ទូឌីយោគម្របបទ" },
  "/vocal-separator": { en: "Vocal Separator", km: "បំបែកសំឡេងច្រៀង" },
  "/separation": { en: "Vocal Separator", km: "បំបែកសំឡេងច្រៀង" },
  "/dashboard/music-editor": { en: "Music Editor", km: "កែសម្រួលតន្ត្រី" },
  "/audio-enhancer": { en: "Audio Enhancer", km: "បង្កើនគុណភាពសំឡេង" },
  "/dashboard/audio-enhancement": { en: "Audio Enhancement", km: "បង្កើនគុណភាពសំឡេង" },
  "/dashboard/queue": { en: "Job Queue", km: "ជួរការងារផលិតកម្ម" },
  "/queue": { en: "Job Queue", km: "ជួរការងារផលិតកម្ម" },
  "/library": { en: "My Songs", km: "បទចម្រៀងរបស់ខ្ញុំ" },
  "/projects": { en: "Projects", km: "គម្រោងតន្ត្រី" },
  "/projects/new": { en: "New Project", km: "បង្កើតគម្រោងថ្មី" },
  "/history": { en: "Queue & History", km: "ជួរការងារ និងប្រវត្តិ" },
  "/trash": { en: "Trash", km: "ធុងសំរាម" },
  "/convert-audio": { en: "Audio Converter", km: "បម្លែងឯកសារសំឡេង" },
  "/profile": { en: "Personal Information", km: "ព័ត៌មានផ្ទាល់ខ្លួន" },
  "/credits": { en: "Credits & Usage", km: "ក្រេឌីត និងការប្រើប្រាស់" },
  "/subscription": { en: "My Subscription", km: "គម្រោងជាវរបស់ខ្ញុំ" },
  "/settings": { en: "Settings", km: "ការកំណត់" },
  "/settings/language": { en: "Language", km: "ភាសា" },
  "/settings/appearance": { en: "Appearance", km: "រូបរាង" },
  "/settings/notifications": { en: "Notifications", km: "ការជូនដំណឹង" },
  "/settings/audio": { en: "Audio Settings", km: "ការកំណត់សំឡេង" },
  "/settings/general": { en: "Preferences", km: "ការកំណត់ទូទៅ" },
  "/general": { en: "Preferences", km: "ការកំណត់ទូទៅ" },
  "/support": { en: "Help & Support", km: "ជំនួយ និងគាំទ្រ" },
};

function humanizeSegment(segment: string): string {
  return segment
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function resolveStudioPageTitle(
  pathname: string,
  locale: "en" | "km",
  fallbackPageLabel?: string,
): string {
  const cleanPath = (pathname || "/").split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";
  const exact = STUDIO_ROUTE_TITLES[cleanPath];
  if (exact) {
    return `${locale === "km" ? exact.km : exact.en} | MusicKH AI Studio`;
  }
  if (cleanPath.startsWith("/projects/")) {
    return `${locale === "km" ? "ព័ត៌មានគម្រោង" : "Project Details"} | MusicKH AI Studio`;
  }
  if (fallbackPageLabel && fallbackPageLabel.trim()) {
    return `${fallbackPageLabel.trim()} | MusicKH AI Studio`;
  }
  const lastSeg = cleanPath.split("/").filter(Boolean).pop();
  const label = lastSeg ? humanizeSegment(lastSeg) : locale === "km" ? "ស្ទូឌីយោ" : "Studio";
  return `${label} | MusicKH AI Studio`;
}

export function resolveAdminPageTitle(
  pathname: string,
  locale: "en" | "km",
  activeItemLabel?: string,
): string {
  if (activeItemLabel && activeItemLabel.trim()) {
    return `${activeItemLabel.trim()} | MusicKH AI Admin`;
  }
  const cleanPath = (pathname || "/admin").split("?")[0].split("#")[0].replace(/\/+$/, "") || "/admin";
  if (cleanPath === "/admin" || cleanPath === "/dashboard") {
    return `${locale === "km" ? "ផ្ទាំងគ្រប់គ្រង" : "Admin Dashboard"} | MusicKH AI Admin`;
  }
  const segments = cleanPath.replace(/^\/admin\/?/, "").split("/").filter(Boolean);
  const label = segments.length > 0 ? humanizeSegment(segments[segments.length - 1]) : "Admin Console";
  return `${label} | MusicKH AI Admin`;
}
