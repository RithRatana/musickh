import { buildPublicMetadata } from "@/lib/public-metadata";
import { AudioToolLandingView } from "@/components/public/AudioToolLandingView";

export const metadata = buildPublicMetadata({
  title: "Audio Enhancer | បង្កើនគុណភាពសំឡេង",
  description:
    "Reduce background noise, balance loudness, and polish vocal clarity for recordings and podcasts in MusicKH AI Studio.",
  path: "/audio-enhancer",
});

export default function AudioEnhancerPage() {
  return <AudioToolLandingView slug="audio-enhancer" />;
}
