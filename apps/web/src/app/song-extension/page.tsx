import type { Metadata } from "next";
import { CreateToolLandingView } from "@/components/public/CreateToolLandingView";

export const metadata: Metadata = {
  title: "Song Extension",
  description: "Extend short musical ideas into full-length songs with consistent tempo and style in MusicKH AI Studio.",
};

export default function Page() {
  return <CreateToolLandingView slug="song-extension" />;
}
