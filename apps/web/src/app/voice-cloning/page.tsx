import type { Metadata } from "next";
import { VoiceToolLandingView } from "@/components/public/VoiceToolLandingView";

export const metadata: Metadata = {
  title: "Voice Cloning | ក្លូនសំឡេង",
  description:
    "Consent-first vocal modeling and authorized voice cloning workflows inside MusicKH AI Studio.",
  alternates: {
    canonical: "/voice-cloning",
  },
};

export default function VoiceCloningPage() {
  return <VoiceToolLandingView slug="voice-cloning" />;
}
