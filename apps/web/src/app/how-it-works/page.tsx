import { cookies, headers } from "next/headers";
import type { Metadata } from "next";
import { HowItWorksView } from "@/components/public/HowItWorksView";

export async function generateMetadata(): Promise<Metadata> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const routeLocale = headerStore.get("x-musickh-locale");
  const cookieLocale = cookieStore.get("kh_locale")?.value;
  const locale =
    routeLocale === "km" || routeLocale === "en"
      ? routeLocale
      : cookieLocale === "km"
        ? "km"
        : "en";
  const title =
    locale === "km"
      ? "MusicKH AI – របៀបប្រើប្រាស់"
      : "MusicKH AI – How It Works";

  return {
    title: { absolute: title },
    description:
      "Learn how MusicKH AI turns Khmer or English lyrics, prompts, and vocals into studio-ready AI music, voice conversions, and mastered tracks.",
  };
}

export default function HowItWorksPage() {
  return <HowItWorksView />;
}
