import type { Metadata } from "next";
import { ExploreView } from "@/components/public/ExploreAndFeaturesViews";

export const metadata: Metadata = {
  title: "Explore AI Music & Khmer Styles",
  description:
    "Discover and preview Khmer Romvong, Electro Kantrum, Emotional Pop, and Acoustic Lo-Fi AI music styles on MusicKH AI.",
};

export default function ExplorePage() {
  return <ExploreView />;
}
