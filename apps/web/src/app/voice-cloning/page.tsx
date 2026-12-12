import { buildPublicMetadata } from "@/lib/public-metadata";
import { VoiceToolLandingView } from "@/components/public/VoiceToolLandingView";

export const metadata = buildPublicMetadata({
  title: "Voice Cloning | ក្លូនសំឡេង",
  description:
    "Consent-first vocal modeling and authorized voice cloning workflows inside MusicKH AI Studio.",
  path: "/voice-cloning",
});

export default function VoiceCloningPage() {
  return <VoiceToolLandingView slug="voice-cloning" />;
}
