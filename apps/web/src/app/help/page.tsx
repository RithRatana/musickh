import { cookies, headers } from "next/headers";
import type { Metadata } from "next";
import { HelpHubView } from "@/components/public/HelpViews";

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
      ? "MusicKH AI – មជ្ឈមណ្ឌលជំនួយ និងការគាំទ្រ"
      : "MusicKH AI – Help Center & Support";

  return {
    title: { absolute: title },
    description:
      "Get help with MusicKH AI studio documentation, frequently asked questions, credit guidelines, and support channels.",
  };
}

export default function HelpPage() {
  return <HelpHubView />;
}
