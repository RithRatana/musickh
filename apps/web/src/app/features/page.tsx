import type { Metadata } from "next";
import { FeaturesView } from "@/components/public/ExploreAndFeaturesViews";

export const metadata: Metadata = {
  title: "Platform Features",
  description:
    "Explore MusicKH AI features: ACE-Step music generation, Khmer Voice Studio, batch generation, private music library, and real-time job queues.",
};

export default function FeaturesPage() {
  return <FeaturesView />;
}
