import type { Metadata } from "next";
import { DiscoverHubView } from "@/components/public/DiscoverHubView";

export const metadata: Metadata = {
  title: "Featured Music | តន្ត្រីពិសេស",
  description:
    "Browse featured creative blueprints and curated Khmer & AI music directions on MusicKH AI.",
  alternates: {
    canonical: "/discover/featured",
  },
};

export default function DiscoverFeaturedPage() {
  return <DiscoverHubView mode="featured" />;
}
