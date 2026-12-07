import type { Metadata } from "next";
import { HelpDocumentationView } from "@/components/public/HelpViews";

export const metadata: Metadata = {
  title: "Studio Documentation",
  description:
    "Documentation for Khmer lyrics prompting, 30–45s full-song voice cloning, Demucs stem separation, and studio credit usage.",
};

export default function HelpDocumentationPage() {
  return <HelpDocumentationView />;
}
