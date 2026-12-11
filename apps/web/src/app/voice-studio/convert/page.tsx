import { buildPublicMetadata } from "@/lib/public-metadata";
import { VoiceStudioConvertView } from "@/components/public/VoiceStudioViews";

export const metadata = buildPublicMetadata({
  title: "Voice Conversion & Full-Song Cloning",
  description:
    "Convert full-song vocals with RMVPE pitch tracking, 30–45s zero-shot Seed-VC samples, and automated FFmpeg instrumental remixing.",
  path: "/voice-studio/convert",
});

export default function VoiceStudioConvertPage() {
  return <VoiceStudioConvertView />;
}
