import type { MetadataRoute } from "next";
import { getProductionSiteUrl } from "@/lib/site-url";

const PUBLIC_PATHS: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}> = [
  { path: "/", changeFrequency: "weekly", priority: 1.0 },
  { path: "/pricing", changeFrequency: "weekly", priority: 0.9 },
  { path: "/features", changeFrequency: "weekly", priority: 0.9 },
  { path: "/explore", changeFrequency: "weekly", priority: 0.9 },
  { path: "/ai-studio", changeFrequency: "weekly", priority: 0.9 },
  { path: "/discover", changeFrequency: "weekly", priority: 0.8 },
  { path: "/discover/trending", changeFrequency: "weekly", priority: 0.8 },
  { path: "/discover/featured", changeFrequency: "weekly", priority: 0.8 },
  { path: "/community", changeFrequency: "weekly", priority: 0.7 },
  { path: "/about", changeFrequency: "monthly", priority: 0.7 },
  { path: "/voice-conversion", changeFrequency: "weekly", priority: 0.9 },
  { path: "/ai-music", changeFrequency: "weekly", priority: 0.9 },
  { path: "/ai-music/create", changeFrequency: "weekly", priority: 0.8 },
  { path: "/ai-music/batch", changeFrequency: "weekly", priority: 0.7 },
  { path: "/ai-music-generator", changeFrequency: "weekly", priority: 0.9 },
  { path: "/lyrics-generator", changeFrequency: "weekly", priority: 0.8 },
  { path: "/instrumental-generator", changeFrequency: "weekly", priority: 0.8 },
  { path: "/song-extension", changeFrequency: "weekly", priority: 0.8 },
  { path: "/music-remix", changeFrequency: "weekly", priority: 0.8 },
  { path: "/music-cover-generator", changeFrequency: "weekly", priority: 0.8 },
  { path: "/voice-studio", changeFrequency: "weekly", priority: 0.9 },
  { path: "/voice-studio/convert", changeFrequency: "weekly", priority: 0.8 },
  { path: "/voice-studio/models", changeFrequency: "weekly", priority: 0.8 },
  { path: "/voice-cloning", changeFrequency: "weekly", priority: 0.8 },
  { path: "/text-to-speech", changeFrequency: "weekly", priority: 0.8 },
  { path: "/voice-library", changeFrequency: "weekly", priority: 0.8 },
  { path: "/audio-tools", changeFrequency: "weekly", priority: 0.9 },
  { path: "/audio-tools/separation", changeFrequency: "weekly", priority: 0.8 },
  { path: "/audio-tools/processing", changeFrequency: "weekly", priority: 0.8 },
  { path: "/vocal-separation", changeFrequency: "weekly", priority: 0.8 },
  { path: "/stem-separation", changeFrequency: "weekly", priority: 0.8 },
  { path: "/audio-enhancer", changeFrequency: "weekly", priority: 0.8 },
  { path: "/audio-converter", changeFrequency: "weekly", priority: 0.8 },
  { path: "/audio-trimmer", changeFrequency: "weekly", priority: 0.8 },
  { path: "/help", changeFrequency: "monthly", priority: 0.6 },
  { path: "/help/documentation", changeFrequency: "monthly", priority: 0.6 },
  { path: "/help/faq", changeFrequency: "monthly", priority: 0.6 },
  { path: "/help/contact", changeFrequency: "monthly", priority: 0.6 },
  { path: "/documentation", changeFrequency: "monthly", priority: 0.6 },
  { path: "/faq", changeFrequency: "monthly", priority: 0.6 },
  { path: "/tutorials", changeFrequency: "monthly", priority: 0.6 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.4 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.4 },
  { path: "/copyright", changeFrequency: "yearly", priority: 0.4 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getProductionSiteUrl();
  if (!siteUrl) return [];

  const lastModified = new Date();
  return PUBLIC_PATHS.map(({ path, changeFrequency, priority }) => ({
    url: new URL(path, siteUrl).toString(),
    lastModified,
    changeFrequency,
    priority,
  }));
}
