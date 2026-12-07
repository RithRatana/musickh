import type { Metadata } from "next";
import { FaqView } from "@/components/public/FaqView";

export const metadata: Metadata = {
  title: "FAQ | សំណួរញឹកញាប់",
  description:
    "Frequently asked questions about MusicKH AI — Studio tools, supported audio formats, RVC voice consent rules, credit protection, and account privacy.",
  alternates: {
    canonical: "/faq",
  },
};

export default function FaqPage() {
  return <FaqView />;
}
