import { buildPublicMetadata } from "@/lib/public-metadata";
import { AudioSeparationView } from "@/components/public/AudioToolsViews";

export const metadata = buildPublicMetadata({
  title: "Vocal Separation & Instrumental Extraction",
  description:
    "Isolate clean vocals and backing instrumentals with Demucs 2-stem and 4-stem separation on MusicKH AI.",
  path: "/audio-tools/separation",
});

export default function AudioToolsSeparationPage() {
  return <AudioSeparationView />;
}
