import { cookies, headers } from "next/headers";
import type { Metadata } from "next";
import { AboutView } from "@/components/public/AboutView";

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
      ? "អំពី MusicKH AI – បេសកកម្ម និងចក្ខុវិស័យរបស់យើង"
      : "About MusicKH AI – Our Mission & Vision";

  return {
    title: { absolute: title },
    description:
      "Learn about MusicKH AI — our vision, mission, consent-first Khmer voice studio, AI music creation tools, and platform security standards.",
    alternates: {
      canonical: "/about",
    },
  };
}

export default function AboutPage() {
  return <AboutView />;
}
