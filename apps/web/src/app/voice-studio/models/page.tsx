import { buildPublicMetadata } from "@/lib/public-metadata";
import { VoiceStudioModelsView } from "@/components/public/VoiceStudioViews";

export const metadata = buildPublicMetadata({
  title: "Authorized Voice Models",
  description:
    "Browse licensed Khmer and English studio voice models authorized for music production on MusicKH AI.",
  path: "/voice-studio/models",
});

export default function VoiceStudioModelsPage() {
  return <VoiceStudioModelsView />;
}
