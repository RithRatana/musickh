import { buildPublicMetadata } from "@/lib/public-metadata";
import { DiscoverHubView } from "@/components/public/DiscoverHubView";

export const metadata = buildPublicMetadata({
  title: "Featured Music | តន្ត្រីពិសេស",
  description:
    "Browse featured creative blueprints and curated Khmer & AI music directions on MusicKH AI.",
  path: "/discover/featured",
});

export default function DiscoverFeaturedPage() {
  return <DiscoverHubView mode="featured" />;
}
