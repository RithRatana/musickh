import type { Metadata } from "next";
import { AudioToolLandingView } from "@/components/public/AudioToolLandingView";

export const metadata: Metadata = {
  title: "Stem Separation | បំបែកសំឡេងជា ៤ ផ្នែក",
  description:
    "Split full audio mixes into 4 isolated stems — Vocals, Drums, Bass, and Other instruments — with Demucs in MusicKH AI Studio.",
  alternates: {
    canonical: "/stem-separation",
  },
};

export default function StemSeparationPage() {
  return <AudioToolLandingView slug="stem-separation" />;
}
