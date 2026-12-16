import { buildPublicMetadata } from "@/lib/public-metadata";
import { TutorialsView } from "@/components/public/TutorialsView";

export const metadata = buildPublicMetadata({
  title: "Tutorials & Guides | មេរៀន និងការណែនាំ",
  description:
    "Step-by-step MusicKH AI tutorials covering AI song creation, authorized RVC voice conversion, vocal separation, lyrics structuring, and audio enhancement.",
  path: "/tutorials",
});

export default function TutorialsPage() {
  return <TutorialsView />;
}
