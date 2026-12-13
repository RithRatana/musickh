import { buildPublicMetadata } from "@/lib/public-metadata";
import { VoiceToolLandingView } from "@/components/public/VoiceToolLandingView";

export const metadata = buildPublicMetadata({
  title: "Voice Library | បណ្ណាល័យសំឡេង",
  description:
    "Browse verified, consent-backed RVC vocal models available inside the MusicKH AI Studio Voice Library.",
  path: "/voice-library",
});

export default function VoiceLibraryPage() {
  return <VoiceToolLandingView slug="voice-library" />;
}
