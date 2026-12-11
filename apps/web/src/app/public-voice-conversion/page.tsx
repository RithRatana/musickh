import { buildPublicMetadata } from "@/lib/public-metadata";
import { VoiceToolLandingView } from "@/components/public/VoiceToolLandingView";

export const metadata = buildPublicMetadata({
  title: "Voice Conversion (RVC) | បម្លែងសំឡេង",
  description:
    "Transform singing vocals naturally using authorized RVC v2 voice models with pitch control inside MusicKH AI Studio.",
  path: "/voice-conversion",
});

export default function PublicVoiceConversionPage() {
  return <VoiceToolLandingView slug="voice-conversion" />;
}
