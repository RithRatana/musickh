import type { Metadata } from "next";
import { DocumentationView } from "@/components/public/DocumentationView";

export const metadata: Metadata = {
  title: "Documentation | ឯកសារណែនាំ",
  description:
    "Complete MusicKH AI platform documentation covering AI music generation, authorized RVC voice conversion, vocal separation, audio formats, and safety guidelines.",
  alternates: {
    canonical: "/documentation",
  },
};

export default function DocumentationPage() {
  return <DocumentationView />;
}
