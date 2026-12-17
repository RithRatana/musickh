export const STATIC_PUBLIC_SITE_CONFIG = {
  general: {
    site_name: "MusicKH AI",
    tagline_en: "AI music and voice tools",
    tagline_km: "ឧបករណ៍តន្ត្រី និងសំឡេង AI",
  },
  homepage: {},
  seo: {},
  announcement: { enabled: false },
  maintenance: { maintenance_mode: false },
};

export async function getPublicSiteConfig(fetchImpl: typeof fetch = fetch) {
  try {
    const response = await fetchImpl("/api/public/site-config", { next: { revalidate: 300 } } as RequestInit);
    if (!response.ok) return STATIC_PUBLIC_SITE_CONFIG;
    const data = await response.json();
    return {
      general: { ...STATIC_PUBLIC_SITE_CONFIG.general, ...(data.general || {}) },
      homepage: { ...STATIC_PUBLIC_SITE_CONFIG.homepage, ...(data.homepage || {}) },
      seo: { ...STATIC_PUBLIC_SITE_CONFIG.seo, ...(data.seo || {}) },
      announcement: { ...STATIC_PUBLIC_SITE_CONFIG.announcement, ...(data.announcement || {}) },
      maintenance: { ...STATIC_PUBLIC_SITE_CONFIG.maintenance, ...(data.maintenance || {}) },
    };
  } catch {
    return STATIC_PUBLIC_SITE_CONFIG;
  }
}
