import type { Metadata } from "next";
import { VoiceStudioHubView } from "@/components/public/VoiceStudioViews";

export const metadata: Metadata = {
  title: "Khmer Voice Studio",
  description:
    "Authorized full-song Khmer voice cloning with RVC v2 studio models, 30–45s zero-shot conversion, and automated Demucs remixing.",
};

export default function VoiceStudioPage() {
  return <VoiceStudioHubView />;
}
