import type { Metadata } from "next";
import { TutorialsView } from "@/components/public/TutorialsView";

export const metadata: Metadata = {
  title: "Tutorials & Guides | មេរៀន និងការណែនាំ",
  description:
    "Step-by-step MusicKH AI tutorials covering AI song creation, authorized RVC voice conversion, vocal separation, lyrics structuring, and audio enhancement.",
  alternates: {
    canonical: "/tutorials",
  },
};

export default function TutorialsPage() {
  return <TutorialsView />;
}
