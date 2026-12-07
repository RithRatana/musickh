import type { Metadata } from "next";
import { AudioProcessingView } from "@/components/public/AudioToolsViews";

export const metadata: Metadata = {
  title: "Audio Processing & Format Converter",
  description:
    "Convert audio between MP3, WAV, FLAC, OGG, and M4A with studio bitrate and sample-rate controls at zero credit cost.",
};

export default function AudioToolsProcessingPage() {
  return <AudioProcessingView />;
}
