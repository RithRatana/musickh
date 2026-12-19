import { buildPublicMetadata } from "@/lib/public-metadata";
import { VoiceToolLandingView } from "@/components/public/VoiceToolLandingView";

export const metadata = buildPublicMetadata({
  title: "AI Song Cover | ច្រៀងតាមបទ AI",
  description:
    "Transform singing vocals naturally using authorized studio voice models with pitch control inside MusicKH AI Studio.",
  path: "/voice-conversion",
});

export default function PublicVoiceConversionPage() {
  return <VoiceToolLandingView slug="voice-conversion" />;
}
