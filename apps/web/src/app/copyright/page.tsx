import type { Metadata } from "next";
import { LegalPageView } from "@/components/public/LegalPageView";

export const metadata: Metadata = {
  title: "Copyright & Voice Consent | សិទ្ធិអ្នកនិពន្ធ និងការយល់ព្រមសំឡេង",
  description:
    "MusicKH AI Copyright and Voice-Owner Consent Policy including mandatory authorization rules and takedown notice procedures.",
  alternates: {
    canonical: "/copyright",
  },
};

export default function CopyrightPolicyPage() {
  return <LegalPageView slug="copyright" />;
}
