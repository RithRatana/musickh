import { buildPublicMetadata } from "@/lib/public-metadata";
import { CreateToolLandingView } from "@/components/public/CreateToolLandingView";

export const metadata = buildPublicMetadata({
  title: "Instrumental Generator",
  description:
    "Create studio-quality vocal-free instrumentals, backing tracks, and beats with MusicKH AI.",
  path: "/instrumental-generator",
});

export default function Page() {
  return <CreateToolLandingView slug="instrumental-generator" />;
}
