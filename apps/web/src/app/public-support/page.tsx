import { cookies, headers } from "next/headers";
import type { Metadata } from "next";
import { PublicSupportView } from "@/components/public/PublicSupportView";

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
      ? "MusicKH AI – ជំនួយ និងការគាំទ្រ"
      : "MusicKH AI – Support Center";

  return {
    title: { absolute: title },
    description:
      "Contact MusicKH AI support, get help with AI music generation, voice conversion, studio credits, and review frequently asked questions.",
  };
}

export default function PublicSupportPage() {
  return <PublicSupportView />;
}
