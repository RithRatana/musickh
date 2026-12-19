import { buildPublicMetadata } from "@/lib/public-metadata";
import { AudioToolsHubView } from "@/components/public/AudioToolsViews";

export const metadata = buildPublicMetadata({
  title: "Audio Tools",
  description:
    "Studio audio tools including AI vocal separation, instrumental extraction, and instant browser audio format conversion.",
  path: "/audio-tools",
});

export default function AudioToolsPage() {
  return <AudioToolsHubView />;
}
