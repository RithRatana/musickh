import type { Metadata } from "next";
import { VoiceStudioModelsView } from "@/components/public/VoiceStudioViews";

export const metadata: Metadata = {
  title: "Authorized Voice Models",
  description:
    "Browse licensed Khmer and English studio voice models authorized for music production on MusicKH AI.",
};

export default function VoiceStudioModelsPage() {
  return <VoiceStudioModelsView />;
}
