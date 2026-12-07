import type { Metadata } from "next";
import { CreateToolLandingView } from "@/components/public/CreateToolLandingView";

export const metadata: Metadata = {
  title: "Music Cover Generator",
  description: "Produce authorized AI song covers using vocal separation and consent-verified RVC voice models.",
};

export default function Page() {
  return <CreateToolLandingView slug="music-cover-generator" />;
}
