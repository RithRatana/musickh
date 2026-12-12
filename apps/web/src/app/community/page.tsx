import { cookies, headers } from "next/headers";
import type { Metadata } from "next";
import { CommunityView } from "@/components/public/CommunityView";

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
      ? "MusicKH AI – សហគមន៍អ្នកបង្កើតតន្ត្រី"
      : "MusicKH AI – Music Creator Community";

  return {
    title: { absolute: title },
    description:
      "Connect with the MusicKH AI creator community, read official platform announcements, and explore our consent-first creator guidelines.",
    alternates: {
      canonical: "/community",
    },
  };
}

export default function CommunityPage() {
  return <CommunityView />;
}
