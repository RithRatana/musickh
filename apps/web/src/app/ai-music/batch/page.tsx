import type { Metadata } from "next";
import { AiMusicBatchView } from "@/components/public/AiMusicViews";

export const metadata: Metadata = {
  title: "Batch Music Generation",
  description:
    "Run up to 20 AI music, voice conversion, and stem separation jobs in parallel with real-time queue tracking.",
};

export default function AiMusicBatchPage() {
  return <AiMusicBatchView />;
}
