import { cookies, headers } from "next/headers";
import type { Metadata } from "next";
import { ExploreView } from "@/components/public/ExploreAndFeaturesViews";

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
      ? "MusicKH AI – ស្វែងរក និងស្វែងយល់ពីតន្ត្រី AI"
      : "MusicKH AI – Explore AI Music & Discover Songs";

  return {
    title: { absolute: title },
    description:
      "Discover and preview Khmer Romvong, Electro Kantrum, Emotional Pop, and Acoustic Lo-Fi AI music styles on MusicKH AI.",
  };
}

export default function ExplorePage() {
  return <ExploreView />;
}
