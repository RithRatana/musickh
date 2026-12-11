import { buildPublicMetadata } from "@/lib/public-metadata";
import { AiMusicHubView } from "@/components/public/AiMusicViews";

export const metadata = buildPublicMetadata({
  title: "AI Music Creation",
  description:
    "Create original Khmer and modern songs with ACE-Step AI synthesis, structured lyrics, custom BPM, and parallel batch generation.",
  path: "/ai-music",
});

export default function AiMusicPage() {
  return <AiMusicHubView />;
}
