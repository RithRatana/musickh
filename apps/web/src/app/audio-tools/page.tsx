import type { Metadata } from "next";
import { AudioToolsHubView } from "@/components/public/AudioToolsViews";

export const metadata: Metadata = {
  title: "Audio Tools",
  description:
    "Studio audio tools including Demucs vocal separation, instrumental extraction, and free FFmpeg format conversion.",
};

export default function AudioToolsPage() {
  return <AudioToolsHubView />;
}
