import type { Metadata } from "next";
import { CreateToolLandingView } from "@/components/public/CreateToolLandingView";

export const metadata: Metadata = {
  title: "AI Music Generator",
  description: "Generate complete Khmer and modern studio songs with vocals and instrumentation using MusicKH AI.",
};

export default function Page() {
  return <CreateToolLandingView slug="ai-music-generator" />;
}
