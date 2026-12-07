import type { Metadata } from "next";
import { CreateToolLandingView } from "@/components/public/CreateToolLandingView";

export const metadata: Metadata = {
  title: "Instrumental Generator",
  description: "Create studio-quality vocal-free instrumentals, backing tracks, and beats with MusicKH AI.",
};

export default function Page() {
  return <CreateToolLandingView slug="instrumental-generator" />;
}
