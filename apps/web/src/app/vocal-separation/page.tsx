import { buildPublicMetadata } from "@/lib/public-metadata";
import { AudioToolLandingView } from "@/components/public/AudioToolLandingView";

export const metadata = buildPublicMetadata({
  title: "Vocal Separation | បំបែកសំឡេងច្រៀង",
  description:
    "Isolate clean vocals and backing instrumentals from any track using Demucs AI inside MusicKH AI Studio.",
  path: "/vocal-separation",
});

export default function VocalSeparationPage() {
  return <AudioToolLandingView slug="vocal-separation" />;
}
