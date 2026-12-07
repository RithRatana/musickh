import type { Metadata } from "next";
import { LegalPageView } from "@/components/public/LegalPageView";

export const metadata: Metadata = {
  title: "Terms of Service | លក្ខខណ្ឌប្រើប្រាស់",
  description:
    "Read the MusicKH AI Terms of Service governing acceptable use, Studio accounts, credits, automated failed-job refunds, and platform availability.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsOfServicePage() {
  return <LegalPageView slug="terms" />;
}
