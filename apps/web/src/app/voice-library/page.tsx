import type { Metadata } from "next";
import { VoiceToolLandingView } from "@/components/public/VoiceToolLandingView";

export const metadata: Metadata = {
  title: "Voice Library | បណ្ណាល័យសំឡេង",
  description:
    "Browse verified, consent-backed RVC vocal models available inside the MusicKH AI Studio Voice Library.",
  alternates: {
    canonical: "/voice-library",
  },
};

export default function VoiceLibraryPage() {
  return <VoiceToolLandingView slug="voice-library" />;
}
