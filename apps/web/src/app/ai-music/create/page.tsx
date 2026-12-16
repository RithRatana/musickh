import { buildPublicMetadata } from "@/lib/public-metadata";
import { AiMusicCreateView } from "@/components/public/AiMusicViews";

export const metadata = buildPublicMetadata({
  title: "Create AI Music",
  description:
    "Compose Khmer and studio songs with custom lyrics tags, BPM controls, and instrumental mode on MusicKH AI.",
  path: "/ai-music/create",
});

export default function AiMusicCreatePage() {
  return <AiMusicCreateView />;
}
