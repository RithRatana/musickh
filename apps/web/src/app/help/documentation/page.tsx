import { buildPublicMetadata } from "@/lib/public-metadata";
import { HelpDocumentationView } from "@/components/public/HelpViews";

export const metadata = buildPublicMetadata({
  title: "Studio Documentation",
  description:
    "Documentation for Khmer lyrics prompting, 30–45s full-song voice cloning, Demucs stem separation, and studio credit usage.",
  path: "/help/documentation",
});

export default function HelpDocumentationPage() {
  return <HelpDocumentationView />;
}
