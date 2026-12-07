import type { Metadata } from "next";
import { LegalPageView } from "@/components/public/LegalPageView";

export const metadata: Metadata = {
  title: "Privacy Policy | គោលការណ៍ឯកជនភាព",
  description:
    "Read the MusicKH AI Privacy Policy covering account security, private Studio audio storage, cookies, and data deletion rights.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPolicyPage() {
  return <LegalPageView slug="privacy" />;
}
