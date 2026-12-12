import { buildPublicMetadata } from "@/lib/public-metadata";
import { CreateToolLandingView } from "@/components/public/CreateToolLandingView";

export const metadata = buildPublicMetadata({
  title: "Lyrics Generator",
  description:
    "Craft structured Khmer and English song lyrics ready for AI music synthesis in MusicKH AI Studio.",
  path: "/lyrics-generator",
});

export default function Page() {
  return <CreateToolLandingView slug="lyrics-generator" />;
}
