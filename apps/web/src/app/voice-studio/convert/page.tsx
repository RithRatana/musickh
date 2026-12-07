import type { Metadata } from "next";
import { VoiceStudioConvertView } from "@/components/public/VoiceStudioViews";

export const metadata: Metadata = {
  title: "Voice Conversion & Full-Song Cloning",
  description:
    "Convert full-song vocals with RMVPE pitch tracking, 30–45s zero-shot Seed-VC samples, and automated FFmpeg instrumental remixing.",
};

export default function VoiceStudioConvertPage() {
  return <VoiceStudioConvertView />;
}
