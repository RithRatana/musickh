import type { Metadata } from "next";
import { CreateToolLandingView } from "@/components/public/CreateToolLandingView";

export const metadata: Metadata = {
  title: "Music Remix",
  description: "Reimagine existing songs and lyrics in fresh genres like EDM, Lo-fi, Acoustic, or Khmer Fusion.",
};

export default function Page() {
  return <CreateToolLandingView slug="music-remix" />;
}
