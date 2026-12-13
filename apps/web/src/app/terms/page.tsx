import { buildPublicMetadata } from "@/lib/public-metadata";
import { LegalPageView } from "@/components/public/LegalPageView";

export const metadata = buildPublicMetadata({
  title: "Terms of Service | លក្ខខណ្ឌប្រើប្រាស់",
  description:
    "Read the MusicKH AI Terms of Service governing acceptable use, Studio accounts, credits, automated failed-job refunds, and platform availability.",
  path: "/terms",
});

export default function TermsOfServicePage() {
  return <LegalPageView slug="terms" />;
}
