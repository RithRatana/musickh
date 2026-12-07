import type { Metadata } from "next";
import { AudioSeparationView } from "@/components/public/AudioToolsViews";

export const metadata: Metadata = {
  title: "Vocal Separation & Instrumental Extraction",
  description:
    "Isolate clean vocals and backing instrumentals with Demucs 2-stem and 4-stem separation on MusicKH AI.",
};

export default function AudioToolsSeparationPage() {
  return <AudioSeparationView />;
}
