import type { Metadata } from "next";
import { DiscoverHubView } from "@/components/public/DiscoverHubView";

export const metadata: Metadata = {
  title: "Trending Creations | តន្ត្រីកំពុងពេញនិយម",
  description:
    "Discover trending music styles, prompt blueprints, and popular audio production workflows on MusicKH AI.",
  alternates: {
    canonical: "/discover/trending",
  },
};

export default function DiscoverTrendingPage() {
  return <DiscoverHubView mode="trending" />;
}
