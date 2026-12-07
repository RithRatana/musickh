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
        "/dashboard",
        "/forgot-password",
        "/history",
        "/library",
        "/login",
        "/profile",
        "/projects",
        "/register",
        "/separation",
        "/settings",
        "/voice-conversion",
      ],
    },
    ...(siteUrl ? { sitemap: new URL("/sitemap.xml", siteUrl).toString() } : {}),
  };
}
