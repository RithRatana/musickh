import type { Metadata } from "next";
import { AudioToolLandingView } from "@/components/public/AudioToolLandingView";

export const metadata: Metadata = {
  title: "Vocal Separation | បំបែកសំឡេងច្រៀង",
  description:
    "Isolate clean vocals and backing instrumentals from any track using Demucs AI inside MusicKH AI Studio.",
  alternates: {
    canonical: "/vocal-separation",
  },
};

export default function VocalSeparationPage() {
  return <AudioToolLandingView slug="vocal-separation" />;
}
