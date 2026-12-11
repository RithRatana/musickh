import type { MetadataRoute } from "next";
import { getProductionSiteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getProductionSiteUrl();

  return {
    rules: {
      userAgent: "*",
      disallow: [
        "/admin",
        "/batch",
        "/convert-audio",
        "/create",
        "/credits",
        "/dashboard",
        "/forgot-password",
        "/history",
        "/library",
        "/login",
        "/pending-approval",
        "/playlists",
        "/profile",
        "/projects",
        "/public-voice-conversion",
        "/register",
        "/separation",
        "/settings",
        "/subscription",
        "/support",
        "/trash",
      ],
    },
    ...(siteUrl ? { sitemap: new URL("/sitemap.xml", siteUrl).toString() } : {}),
  };
}
