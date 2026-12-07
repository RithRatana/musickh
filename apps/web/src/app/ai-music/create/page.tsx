import type { Metadata } from "next";
import { AiMusicCreateView } from "@/components/public/AiMusicViews";

export const metadata: Metadata = {
  title: "Create AI Music",
  description:
    "Compose Khmer and studio songs with custom lyrics tags, BPM controls, and instrumental mode on MusicKH AI.",
};

export default function AiMusicCreatePage() {
  return <AiMusicCreateView />;
}
