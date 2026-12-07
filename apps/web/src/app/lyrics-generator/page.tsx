import type { Metadata } from "next";
import { CreateToolLandingView } from "@/components/public/CreateToolLandingView";

export const metadata: Metadata = {
  title: "Lyrics Generator",
  description: "Craft structured Khmer and English song lyrics ready for AI music synthesis in MusicKH AI Studio.",
};

export default function Page() {
  return <CreateToolLandingView slug="lyrics-generator" />;
}
