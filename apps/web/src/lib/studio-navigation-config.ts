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
    icon: "Home",
    items: [{ id: "home", backendKey: "home", labelKey: "studioNav.approved.items.home", descriptionKey: "studioNav.approved.descriptions.home", icon: "House", href: "/studio" }],
  },
  {
    id: "ai-studio",
    labelKey: "studioNav.approved.groups.aiStudio",
    icon: "Music2",
    items: [
      { id: "ai-music-generator", backendKey: "ai_music_generator", labelKey: "studioNav.approved.items.aiMusicGenerator", descriptionKey: "studioNav.approved.descriptions.aiMusicGenerator", icon: "Music2", href: "/studio/create" },
      { id: "ai-lyrics-generator", backendKey: "lyrics_to_song", labelKey: "studioNav.approved.items.aiLyricsGenerator", descriptionKey: "studioNav.approved.descriptions.aiLyricsGenerator", icon: "PenLine", href: "/studio/lyrics" },
      { id: "ai-voice-studio", backendKey: "voice_studio", labelKey: "studioNav.approved.items.aiVoiceStudio", descriptionKey: "studioNav.approved.descriptions.aiVoiceStudio", icon: "Mic2", href: "/dashboard/voice-conversion" },
      { id: "ai-cover-generator", backendKey: "ai_cover_generator", labelKey: "studioNav.approved.items.aiCoverGenerator", descriptionKey: "studioNav.approved.descriptions.aiCoverGenerator", icon: "Image", href: "/studio/cover" },
      { id: "ai-audio-tools", backendKey: "audio_tools", labelKey: "studioNav.approved.items.aiAudioTools", descriptionKey: "studioNav.approved.descriptions.aiAudioTools", icon: "AudioWaveform", href: "/studio/audio-tools" },
    ],
  },
  {
    id: "my-library",
    labelKey: "studioNav.approved.groups.myLibrary",
    icon: "Library",
    items: [
      { id: "my-songs", backendKey: "all_songs", labelKey: "studioNav.approved.items.mySongs", descriptionKey: "studioNav.approved.descriptions.mySongs", icon: "Library", href: "/library" },
      { id: "playlists", backendKey: "my_playlists", labelKey: "studioNav.approved.items.playlists", descriptionKey: "studioNav.approved.descriptions.playlists", icon: "ListMusic", href: "/playlists" },
      { id: "trash", backendKey: "trash", labelKey: "studioNav.approved.items.trash", descriptionKey: "studioNav.approved.descriptions.trash", icon: "Trash2", href: "/trash" },
    ],
  },
  {
    id: "account",
    labelKey: "studioNav.approved.groups.account",
    icon: "Crown",
    items: [
      { id: "personal-information", backendKey: "profile", labelKey: "studioNav.approved.items.personalInformation", descriptionKey: "studioNav.approved.descriptions.personalInformation", icon: "UserRound", href: "/profile" },
      { id: "security", backendKey: "security", labelKey: "studioNav.approved.items.security", descriptionKey: "studioNav.approved.descriptions.security", icon: "ShieldCheck", href: "/settings" },
      { id: "subscription", backendKey: "subscription", labelKey: "studioNav.approved.items.subscription", descriptionKey: "studioNav.approved.descriptions.subscription", icon: "Crown", href: "/subscription", status: "COMING_SOON" },
      { id: "credits", backendKey: "credits_usage", labelKey: "studioNav.approved.items.credits", descriptionKey: "studioNav.approved.descriptions.credits", icon: "Coins", href: "/credits", status: "COMING_SOON" },
    ],
  },
  {
    id: "preferences",
    labelKey: "studioNav.approved.groups.preferences",
    icon: "Settings",
    items: [
      { id: "language", backendKey: "language", labelKey: "studioNav.approved.items.language", descriptionKey: "studioNav.approved.descriptions.language", icon: "Languages", href: "/settings/language" },
      { id: "appearance", backendKey: "appearance", labelKey: "studioNav.approved.items.appearance", descriptionKey: "studioNav.approved.descriptions.appearance", icon: "Sun", href: "/settings/appearance" },
      { id: "notifications", backendKey: "notifications", labelKey: "studioNav.approved.items.notifications", descriptionKey: "studioNav.approved.descriptions.notifications", icon: "Bell", href: "/settings/notifications" },
      { id: "audio-settings", backendKey: "audio_settings", labelKey: "studioNav.approved.items.audioSettings", descriptionKey: "studioNav.approved.descriptions.audioSettings", icon: "Volume2", href: "/settings/audio" },
      { id: "general-settings", backendKey: "general_settings", labelKey: "studioNav.approved.items.generalSettings", descriptionKey: "studioNav.approved.descriptions.generalSettings", icon: "Settings", href: "/settings/general" },
    ],
  },
];

const PUBLIC_TO_CANONICAL: Record<string, string> = {
  "/studio": "/",
  "/studio/create": "/create",
  "/studio/lyrics": "/dashboard/lyrics-studio",
  "/studio/voice-studio": "/dashboard/voice-conversion",
  "/studio/song-conversion": "/dashboard/voice-conversion",
  "/studio/cover": "/dashboard/cover-art-studio",
  "/studio/audio-tools": "/separation",
  "/studio/songs": "/library",
  "/studio/projects": "/projects",
  "/studio/favorites": "/library",
  "/studio/recently-played": "/history",
  "/studio/playlists": "/playlists",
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
  const staticApprovedKeys = new Set(["voice_studio", "audio_tools", "help_support", "trash", "profile", "security", "language", "appearance", "notifications", "audio_settings", "general_settings"]);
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
      const fallbackStatus = item.status || (item.backendKey === "my_playlists" ? "COMING_SOON" : "ACTIVE");
      const availabilityKey: Record<string, string> = {
        ai_music_generator: "ai_music_generator",
        lyrics_to_song: "lyrics_generator",
        voice_studio: "voice_conversion",
        ai_cover_generator: "music_cover_generator",
        audio_tools: "vocal_separation",
      };
      const availability = toolAvailability[availabilityKey[item.backendKey] || item.backendKey];
      const availabilityStatus = availability === "maintenance" ? "MAINTENANCE" : availability === "coming_soon" ? "COMING_SOON" : availability === "disabled" ? "DISABLED" : availability === "enabled" ? "ACTIVE" : null;
      const effectiveStatus = item.status === "COMING_SOON"
        ? "COMING_SOON"
        : availabilityStatus || (runtime?.status === "DISABLED" ? "DISABLED" : fallbackStatus);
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
