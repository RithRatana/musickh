import { buildPublicMetadata } from "@/lib/public-metadata";
import { DocumentationView } from "@/components/public/DocumentationView";

export const metadata = buildPublicMetadata({
  title: "Documentation | ឯកសារណែនាំ",
  description:
    "Complete MusicKH AI platform documentation covering AI music generation, authorized RVC voice conversion, vocal separation, audio formats, and safety guidelines.",
  path: "/documentation",
});

export default function DocumentationPage() {
  return <DocumentationView />;
}
