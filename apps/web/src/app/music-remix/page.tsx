import { buildPublicMetadata } from "@/lib/public-metadata";
import { CreateToolLandingView } from "@/components/public/CreateToolLandingView";

export const metadata = buildPublicMetadata({
  title: "Music Remix",
  description:
    "Reimagine existing songs and lyrics in fresh genres like EDM, Lo-fi, Acoustic, or Khmer Fusion.",
  path: "/music-remix",
});

export default function Page() {
  return <CreateToolLandingView slug="music-remix" />;
}
