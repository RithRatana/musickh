import type { Metadata } from "next";
import { VoiceToolLandingView } from "@/components/public/VoiceToolLandingView";

export const metadata: Metadata = {
  title: "Text to Speech | បម្លែងអត្ថបទទៅជាសំឡេង",
  description:
    "Turn scripts into clean, natural spoken narration for videos, podcasts, and e-learning inside MusicKH AI Studio.",
  alternates: {
    canonical: "/text-to-speech",
  },
};

export default function TextToSpeechPage() {
  return <VoiceToolLandingView slug="text-to-speech" />;
}
