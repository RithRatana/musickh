import { buildPublicMetadata } from "@/lib/public-metadata";
import { VoiceStudioConvertView } from "@/components/public/VoiceStudioViews";

export const metadata = buildPublicMetadata({
  title: "Voice Conversion & Full-Song Cloning",
  description:
    "Convert full-song vocals with RMVPE pitch tracking, authorized 15–60s SoulX-Singer-SVC reference audio, and automated instrumental mixing.",
  path: "/voice-studio/convert",
});

export default function VoiceStudioConvertPage() {
  return <VoiceStudioConvertView />;
}
