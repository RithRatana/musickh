import { buildPublicMetadata } from "@/lib/public-metadata";
import { AiMusicBatchView } from "@/components/public/AiMusicViews";

export const metadata = buildPublicMetadata({
  title: "Batch Music Generation",
  description:
    "Run up to 20 AI music, voice conversion, and stem separation jobs in parallel with real-time queue tracking.",
  path: "/ai-music/batch",
});

export default function AiMusicBatchPage() {
  return <AiMusicBatchView />;
}
