import type { Metadata } from "next";
import { DiscoverHubView } from "@/components/public/DiscoverHubView";

export const metadata: Metadata = {
  title: "Explore Music | ស្វែងរកតន្ត្រី",
  description:
    "Explore Khmer and international AI music style blueprints, prompt starters, and authorized voice workflows on MusicKH AI.",
  alternates: {
    canonical: "/discover",
  },
};

export default function DiscoverPage() {
  return <DiscoverHubView mode="explore" />;
}
