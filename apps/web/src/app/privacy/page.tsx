import { buildPublicMetadata } from "@/lib/public-metadata";
import { LegalPageView } from "@/components/public/LegalPageView";

export const metadata = buildPublicMetadata({
  title: "Privacy Policy | គោលការណ៍ឯកជនភាព",
  description:
    "Read the MusicKH AI Privacy Policy covering account security, private Studio audio storage, cookies, and data deletion rights.",
  path: "/privacy",
});

export default function PrivacyPolicyPage() {
  return <LegalPageView slug="privacy" />;
}
