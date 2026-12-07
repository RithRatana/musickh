import type { Metadata } from "next";
import { AiMusicHubView } from "@/components/public/AiMusicViews";

export const metadata: Metadata = {
  title: "AI Music Creation",
  description:
    "Create original Khmer and modern songs with ACE-Step AI synthesis, structured lyrics, custom BPM, and parallel batch generation.",
};

export default function AiMusicPage() {
  return <AiMusicHubView />;
}
