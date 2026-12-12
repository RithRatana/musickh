import { buildPublicMetadata } from "@/lib/public-metadata";
import { AudioProcessingView } from "@/components/public/AudioToolsViews";

export const metadata = buildPublicMetadata({
  title: "Audio Processing & Format Converter",
  description:
    "Convert audio between MP3, WAV, FLAC, OGG, and M4A with studio bitrate and sample-rate controls at zero credit cost.",
  path: "/audio-tools/processing",
});

export default function AudioToolsProcessingPage() {
  return <AudioProcessingView />;
}
