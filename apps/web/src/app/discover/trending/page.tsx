import { buildPublicMetadata } from "@/lib/public-metadata";
import { DiscoverHubView } from "@/components/public/DiscoverHubView";

export const metadata = buildPublicMetadata({
  title: "Trending Creations | តន្ត្រីកំពុងពេញនិយម",
  description:
    "Discover trending music styles, prompt blueprints, and popular audio production workflows on MusicKH AI.",
  path: "/discover/trending",
});

export default function DiscoverTrendingPage() {
  return <DiscoverHubView mode="trending" />;
}
