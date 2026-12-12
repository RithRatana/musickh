import { buildPublicMetadata } from "@/lib/public-metadata";
import { FeaturesView } from "@/components/public/ExploreAndFeaturesViews";

export const metadata = buildPublicMetadata({
  title: "Platform Features",
  description:
    "Explore MusicKH AI features: ACE-Step music generation, Khmer Voice Studio, batch generation, private music library, and real-time job queues.",
  path: "/features",
});

export default function FeaturesPage() {
  return <FeaturesView />;
}
