import type { Metadata } from "next";
import { AudioToolLandingView } from "@/components/public/AudioToolLandingView";

export const metadata: Metadata = {
  title: "Audio Trimmer | កាត់តសំឡេង",
  description:
    "Trim silence and cut precision 30–60 second audio hooks for TikTok, Reels, YouTube Shorts, and demos in MusicKH AI Studio.",
  alternates: {
    canonical: "/audio-trimmer",
  },
};

export default function AudioTrimmerPage() {
  return <AudioToolLandingView slug="audio-trimmer" />;
}
