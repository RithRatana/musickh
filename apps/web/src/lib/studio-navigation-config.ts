import type { StudioNavNode, StudioNavStatus } from "@/lib/studio-nav-icons";

export interface ApprovedStudioNavItem {
  id: string;
  backendKey: string;
  labelKey: string;
  descriptionKey: string;
  icon: string;
  href: string;
  status?: StudioNavStatus;
  children?: ApprovedStudioNavItem[];
}

export interface ApprovedStudioNavGroup {
  id: string;
  labelKey: string;
  icon: string;
  items: ApprovedStudioNavItem[];
}

/**
 * The user-facing Studio information architecture. `href` values are stable
 * canonical Studio URLs; middleware maps them to the existing guarded application
 * routes. Backend menu keys are retained so Admin-published status/access data
 * can still be merged into this presentation model.
 */
export const APPROVED_STUDIO_NAVIGATION: ApprovedStudioNavGroup[] = [
  {
    id: "main",
    labelKey: "studioNav.approved.groups.main",
    icon: "House",
    items: [
      { id: "home", backendKey: "home", labelKey: "studioNav.approved.items.home", descriptionKey: "studioNav.approved.descriptions.home", icon: "House", href: "/dashboard" },
    ],
  },
  {
    id: "ai-studio",
    labelKey: "studioNav.approved.groups.aiStudio",
    icon: "Sparkles",
    items: [
      { id: "ai-music-generator", backendKey: "ai_music_generator", labelKey: "studioNav.approved.items.aiMusicGenerator", descriptionKey: "studioNav.approved.descriptions.aiMusicGenerator", icon: "Music2", href: "/ai-music" },
      { id: "ai-voice-studio", backendKey: "voice_studio", labelKey: "studioNav.approved.items.aiVoiceStudio", descriptionKey: "studioNav.approved.descriptions.aiVoiceStudio", icon: "Mic2", href: "/ai-song-cover" },
      { id: "ai-lyrics-generator", backendKey: "lyrics_to_song", labelKey: "studioNav.approved.items.aiLyricsGenerator", descriptionKey: "studioNav.approved.descriptions.aiLyricsGenerator", icon: "PenLine", href: "/ai-lyrics" },
    ],
  },
  {
    id: "audio-tools",
    labelKey: "studioNav.approved.groups.audioTools",
    icon: "Sliders",
    items: [
      { id: "ai-audio-tools", backendKey: "audio_tools", labelKey: "studioNav.approved.items.aiAudioTools", descriptionKey: "studioNav.approved.descriptions.aiAudioTools", icon: "AudioWaveform", href: "/stem-splitter" },
      { id: "audio-enhancer", backendKey: "audio_enhancement", labelKey: "studioNav.approved.items.audioEnhancer", descriptionKey: "studioNav.approved.descriptions.audioEnhancer", icon: "Wand2", href: "/audio-enhancer" },
      { id: "audio-converter", backendKey: "audio_converter", labelKey: "studioNav.approved.items.audioConverter", descriptionKey: "studioNav.approved.descriptions.audioConverter", icon: "Repeat", href: "/audio-converter" },
    ],
  },
  {
    id: "my-library",
    labelKey: "studioNav.approved.groups.myLibrary",
    icon: "Library",
    items: [
      { id: "my-songs", backendKey: "all_songs", labelKey: "studioNav.approved.items.mySongs", descriptionKey: "studioNav.approved.descriptions.mySongs", icon: "Library", href: "/library" },
      { id: "projects", backendKey: "my_projects", labelKey: "studioNav.approved.items.projects", descriptionKey: "studioNav.approved.descriptions.projects", icon: "Folder", href: "/projects" },
      { id: "history", backendKey: "job_history", labelKey: "studioNav.approved.items.history", descriptionKey: "studioNav.approved.descriptions.history", icon: "Clock", href: "/history" },
      { id: "trash", backendKey: "trash", labelKey: "studioNav.approved.items.trash", descriptionKey: "studioNav.approved.descriptions.trash", icon: "Trash2", href: "/trash" },
    ],
  },
  {
    id: "settings",
    labelKey: "studioNav.approved.groups.settings",
    icon: "Settings",
    items: [
      { id: "security", backendKey: "security", labelKey: "studioNav.approved.items.accountPreferences", descriptionKey: "studioNav.approved.descriptions.accountPreferences", icon: "Settings", href: "/settings" },
      { id: "help", backendKey: "help_support", labelKey: "studioNav.approved.items.help", descriptionKey: "studioNav.approved.descriptions.help", icon: "LifeBuoy", href: "/support" },
    ],
  },
];

const PUBLIC_TO_CANONICAL: Record<string, string> = {
  "/": "/dashboard",
  "/studio": "/dashboard",
  "/music-generator": "/ai-music",
  "/ai-music-generator": "/ai-music",
  "/studio/create": "/ai-music",
  "/create": "/ai-music",
  "/music-studio": "/ai-music",
  "/studio/lyrics": "/ai-lyrics",
  "/dashboard/lyrics-studio": "/ai-lyrics",
  "/lyrics-studio": "/ai-lyrics",
  "/studio/voice-studio": "/ai-song-cover",
  "/studio/song-conversion": "/ai-song-cover",
  "/dashboard/voice-conversion": "/ai-song-cover",
  "/dashboard/voice-studio": "/ai-song-cover",
  "/voice-conversion": "/ai-song-cover",
  "/conversion-studio": "/ai-song-cover",
  "/dashboard/ai-video": "/ai-video",
  "/dashboard/ai-music": "/ai-music",
  "/dashboard/ai-cover": "/ai-song-cover",
  "/dashboard/ai-lyrics": "/ai-lyrics",
  "/vocal-separator": "/stem-splitter",
  "/separation": "/stem-splitter",
  "/stem-separation": "/stem-splitter",
  "/vocal-separation": "/stem-splitter",
  "/audio-enhancer": "/dashboard/audio-enhancement",
  "/dashboard/audio-enhancement": "/audio-enhancer",
  "/convert-audio": "/audio-converter",
  "/mixing-mastering": "/mix-master",
  "/studio/cover": "/library",
  "/cover-art-studio": "/library",
  "/dashboard/cover-art-studio": "/library",
  "/batch": "/ai-music",
  "/dashboard/queue": "/history",
  "/queue": "/history",
  "/settings/general": "/settings",
  "/general": "/settings",
  "/profile": "/settings",
  "/studio/audio-tools": "/stem-splitter",
  "/studio/songs": "/library",
  "/studio/projects": "/projects",
  "/studio/favorites": "/library",
  "/studio/recently-played": "/history",
  "/studio/credits": "/credits",
  "/studio/subscription": "/subscription",
  "/studio/settings": "/settings",
  "/studio/help": "/support",
};

export function getCanonicalStudioPath(path: string): string {
  return PUBLIC_TO_CANONICAL[path] || path;
}

function flatten(items: StudioNavNode[]): StudioNavNode[] {
  return items.flatMap((item) => [item, ...(item.children ? flatten(item.children) : [])]);
}

/** Merge backend status/access metadata without allowing stale menu labels/routes to alter the approved IA. */
export function buildApprovedStudioNavigation(
  runtimeItems: StudioNavNode[],
  toolAvailability: Record<string, "enabled" | "disabled" | "coming_soon" | "maintenance"> = {}
): StudioNavNode[] {
  const runtimeByKey = new Map(flatten(runtimeItems).map((item) => [item.menu_key, item]));
  const staticApprovedKeys = new Set([
    "ai_music_generator",
    "lyrics_to_song",
    "voice_studio",
    "audio_tools",
    "audio_enhancement",
    "audio_converter",
    "all_songs",
    "my_playlists",
    "my_projects",
    "job_history",
    "help_support",
    "trash",
    "security",
  ]);
  return APPROVED_STUDIO_NAVIGATION.map((group, groupIndex) => {
    // Home is a direct navigation item, never a collapsible one-item group.
    if (group.id === "main") {
      const item = group.items[0];
      return {
        id: `approved-${item.id}`,
        menu_key: item.backendKey,
        parent_id: null,
        label_en: item.labelKey,
        label_km: item.labelKey,
        description_en: item.descriptionKey,
        description_km: item.descriptionKey,
        icon: item.icon,
        route_path: item.href,
        is_external: false,
        display_order: groupIndex,
        is_visible: true,
        visibility_scope: "authenticated" as const,
        status: "ACTIVE" as const,
        clickable: true,
        required_feature_key: null,
        required_permission: null,
        required_plan: null,
        allowed_roles: ["user", "admin"],
      };
    }

    return {
    id: `approved-${group.id}`,
    menu_key: group.id,
    parent_id: null,
    label_en: group.labelKey,
    label_km: group.labelKey,
    description_en: group.labelKey,
    description_km: group.labelKey,
    icon: group.icon,
    route_path: null,
    is_external: false,
    display_order: groupIndex,
    is_visible: true,
    visibility_scope: "authenticated",
    status: "ACTIVE",
    clickable: false,
    required_feature_key: null,
    required_permission: null,
    required_plan: null,
    allowed_roles: ["user", "admin"],
    children: group.items.flatMap((item, itemIndex) => {
      const runtime = runtimeByKey.get(item.backendKey);
      // A missing runtime item may mean the backend filtered it for role/plan
      // access. Only explicitly approved legacy aliases may safely fall back.
      if (!runtime && !staticApprovedKeys.has(item.backendKey)) return [];
      const fallbackStatus = item.status || "ACTIVE";
      const availabilityKey: Record<string, string> = {
        ai_music_generator: "ai_music_generator",
        lyrics_to_song: "lyrics_generator",
        voice_studio: "voice_conversion",
        audio_tools: "vocal_separation",
        audio_enhancement: "audio_enhancer",
        audio_converter: "audio_converter",
      };
      const availability = toolAvailability[availabilityKey[item.backendKey] || item.backendKey];
      const availabilityStatus = availability === "maintenance" ? "MAINTENANCE" : availability === "disabled" ? "DISABLED" : "ACTIVE";
      const effectiveStatus = availabilityStatus === "MAINTENANCE" || availabilityStatus === "DISABLED"
        ? availabilityStatus
        : (runtime?.status === "DISABLED" ? "DISABLED" : fallbackStatus);
      return [{
        id: `approved-${item.id}`,
        menu_key: item.backendKey,
        parent_id: `approved-${group.id}`,
        label_en: item.labelKey,
        label_km: item.labelKey,
        description_en: item.descriptionKey,
        description_km: item.descriptionKey,
        icon: item.icon,
        route_path: item.href,
        is_external: false,
        display_order: itemIndex,
        is_visible: runtime?.is_visible ?? true,
        visibility_scope: runtime?.visibility_scope ?? "authenticated",
        status: effectiveStatus,
        status_label_en: item.status === "COMING_SOON" || availabilityStatus ? undefined : runtime?.status_label_en,
        status_label_km: item.status === "COMING_SOON" || availabilityStatus ? undefined : runtime?.status_label_km,
        // Approved fallback items remain navigable when the backend omits a
        // runtime node. If a runtime node exists, its visibility still wins.
        clickable: (runtime?.is_visible === false || effectiveStatus === "DISABLED" || effectiveStatus === "COMING_SOON") ? false : true,
        required_feature_key: runtime?.required_feature_key ?? null,
        required_permission: runtime?.required_permission ?? null,
        required_plan: runtime?.required_plan ?? null,
        allowed_roles: runtime?.allowed_roles ?? ["user", "admin"],
      }];
    }),
    };
  });
}
