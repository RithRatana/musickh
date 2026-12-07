import type { Metadata } from "next";
import { HelpFaqView } from "@/components/public/HelpViews";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description:
    "Answers to common questions about MusicKH AI voice cloning, audio formats, Demucs separation, credits, and security.",
};

export default function HelpFaqPage() {
  return <HelpFaqView />;
}
