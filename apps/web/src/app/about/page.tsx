import type { Metadata } from "next";
import { AboutView } from "@/components/public/AboutView";

export const metadata: Metadata = {
  title: "About MusicKH AI | អំពី MusicKH AI",
  description:
    "Learn about MusicKH AI — our vision, mission, consent-first Khmer voice studio, AI music creation tools, and platform security standards.",
  alternates: {
    canonical: "/about",
  },
};

export default function AboutPage() {
  return <AboutView />;
}
