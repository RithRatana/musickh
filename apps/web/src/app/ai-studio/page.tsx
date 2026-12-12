import { buildPublicMetadata } from "@/lib/public-metadata";
import { AiStudioHub } from "@/components/public/AiStudioHub";
import { cookies, headers } from "next/headers";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const routeLocale = headerStore.get("x-musickh-locale");
  const cookieLocale = cookieStore.get("kh_locale")?.value;
  const locale = routeLocale === "km" || routeLocale === "en"
    ? routeLocale
    : cookieLocale === "km"
      ? "km"
      : "en";
  const title = locale === "km"
    ? "MusicKH AI Studio – បង្កើតតន្ត្រីដោយគ្មានដែនកំណត់"
    : "MusicKH AI Studio – Create Music Without Limits";

  const metadata = buildPublicMetadata({
    title,
    description:
      "Entry hub for MusicKH AI Studio: Song Generator, Voice Conversion, Vocal Separation, Instrumental Generator, Remix & Extend, and AI Mixing & Mastering.",
    path: "/ai-studio",
  });

  return {
    ...metadata,
    title: { absolute: title },
  };
}

export default function AiStudioPage() {
  return <AiStudioHub />;
}
