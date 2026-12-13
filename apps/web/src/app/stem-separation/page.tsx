import { buildPublicMetadata } from "@/lib/public-metadata";
import { AudioToolLandingView } from "@/components/public/AudioToolLandingView";

export const metadata = buildPublicMetadata({
  title: "Stem Separation | បំបែកសំឡេងជា ៤ ផ្នែក",
  description:
    "Split full audio mixes into 4 isolated stems — Vocals, Drums, Bass, and Other instruments — with Demucs in MusicKH AI Studio.",
  path: "/stem-separation",
});

export default function StemSeparationPage() {
  return <AudioToolLandingView slug="stem-separation" />;
}
