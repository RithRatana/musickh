import { buildPublicMetadata } from "@/lib/public-metadata";
import { CreateToolLandingView } from "@/components/public/CreateToolLandingView";

export const metadata = buildPublicMetadata({
  title: "Music Cover Generator",
  description:
    "Produce authorized AI song covers using vocal separation and consent-verified studio voice models.",
  path: "/music-cover-generator",
});

export default function Page() {
  return <CreateToolLandingView slug="music-cover-generator" />;
}
