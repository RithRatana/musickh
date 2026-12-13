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
 * public aliases; middleware maps them to the existing guarded application
 * routes. Backend menu keys are retained so Admin-published status/access data
 * can still be merged into this presentation model.
 */
export const APPROVED_STUDIO_NAVIGATION: ApprovedStudioNavGroup[] = [
  {
    id: "main",
    labelKey: "studioNav.approved.groups.main",
    icon: "House",
    items: [
      { id: "home", backendKey: "home", labelKey: "studioNav.approved.items.home", descriptionKey: "studioNav.approved.descriptions.home", icon: "House", href: "/studio" },
    ],
  },
  {
    id: "ai-studio",
    labelKey: "studioNav.approved.groups.aiStudio",
    icon: "Sparkles",
    items: [
      { id: "ai-music-generator", backendKey: "ai_music_generator", labelKey: "studioNav.approved.items.aiMusicGenerator", descriptionKey: "studioNav.approved.descriptions.aiMusicGenerator", icon: "Music2", href: "/ai-music-generator" },
      { id: "ai-voice-studio", backendKey: "voice_studio", labelKey: "studioNav.approved.items.aiVoiceStudio", descriptionKey: "studioNav.approved.descriptions.aiVoiceStudio", icon: "Mic2", href: "/voice-conversion" },
      { id: "ai-lyrics-generator", backendKey: "lyrics_to_song", labelKey: "studioNav.approved.items.aiLyricsGenerator", descriptionKey: "studioNav.approved.descriptions.aiLyricsGenerator", icon: "PenLine", href: "/lyrics-studio" },
      { id: "ai-cover-generator", backendKey: "ai_cover_generator", labelKey: "studioNav.approved.items.aiCoverGenerator", descriptionKey: "studioNav.approved.descriptions.aiCoverGenerator", icon: "Image", href: "/cover-art-studio" },
    ],
  },
  {
    id: "audio-tools",
    labelKey: "studioNav.approved.groups.audioTools",
    icon: "Sliders",
    items: [
      { id: "ai-audio-tools", backendKey: "audio_tools", labelKey: "studioNav.approved.items.aiAudioTools", descriptionKey: "studioNav.approved.descriptions.aiAudioTools", icon: "AudioWaveform", href: "/studio/audio-tools" },
      { id: "audio-enhancer", backendKey: "audio_enhancement", labelKey: "studioNav.approved.items.audioEnhancer", descriptionKey: "studioNav.approved.descriptions.audioEnhancer", icon: "Wand2", href: "/dashboard/audio-enhancement" },
      { id: "audio-converter", backendKey: "audio_converter", labelKey: "studioNav.approved.items.audioConverter", descriptionKey: "studioNav.approved.descriptions.audioConverter", icon: "Repeat", href: "/convert-audio" },
      { id: "batch-studio", backendKey: "batch_studio", labelKey: "studioNav.approved.items.batchStudio", descriptionKey: "studioNav.approved.descriptions.batchStudio", icon: "Layers", href: "/batch" },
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
      { id: "personal-information", backendKey: "profile", labelKey: "studioNav.approved.items.personalInformation", descriptionKey: "studioNav.approved.descriptions.personalInformation", icon: "UserRound", href: "/profile" },
      { id: "security", backendKey: "security", labelKey: "studioNav.approved.items.security", descriptionKey: "studioNav.approved.descriptions.security", icon: "ShieldCheck", href: "/settings" },
      { id: "subscription", backendKey: "subscription", labelKey: "studioNav.approved.items.subscription", descriptionKey: "studioNav.approved.descriptions.subscription", icon: "Crown", href: "/subscription" },
      { id: "credits", backendKey: "credits_usage", labelKey: "studioNav.approved.items.credits", descriptionKey: "studioNav.approved.descriptions.credits", icon: "Coins", href: "/credits" },
      { id: "queue", backendKey: "job_queue", labelKey: "studioNav.approved.items.queue", descriptionKey: "studioNav.approved.descriptions.queue", icon: "Clock", href: "/queue" },
      { id: "preferences", backendKey: "general_settings", labelKey: "studioNav.approved.items.preferences", descriptionKey: "studioNav.approved.descriptions.preferences", icon: "Sliders", href: "/general" },
      { id: "help", backendKey: "help_support", labelKey: "studioNav.approved.items.help", descriptionKey: "studioNav.approved.descriptions.help", icon: "LifeBuoy", href: "/support" },
    ],
  },
];

const PUBLIC_TO_CANONICAL: Record<string, string> = {
  "/studio": "/",
  "/studio/create": "/ai-music-generator",
  "/create": "/ai-music-generator",
  "/studio/lyrics": "/lyrics-studio",
  "/dashboard/lyrics-studio": "/lyrics-studio",
  "/studio/voice-studio": "/voice-conversion",
  "/studio/song-conversion": "/voice-conversion",
  "/dashboard/voice-conversion": "/voice-conversion",
  "/studio/cover": "/cover-art-studio",
  "/dashboard/cover-art-studio": "/cover-art-studio",
  "/dashboard/queue": "/queue",
  "/settings/general": "/general",
  "/studio/audio-tools": "/separation",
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
    "ai_cover_generator",
    "audio_tools",
    "audio_enhancement",
    "audio_converter",
    "batch_studio",
    "all_songs",
    "my_playlists",
    "my_projects",
    "job_history",
    "job_queue",
    "help_support",
    "trash",
    "profile",
    "security",
    "subscription",
    "credits_usage",
    "language",
    "appearance",
    "notifications",
    "audio_settings",
    "general_settings",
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
        ai_cover_generator: "music_cover_generator",
        audio_tools: "vocal_separation",
        audio_enhancement: "audio_enhancer",
        audio_converter: "audio_converter",
        batch_studio: "batch_studio",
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
