import { buildPublicMetadata } from "@/lib/public-metadata";
import { CreateToolLandingView } from "@/components/public/CreateToolLandingView";

export const metadata = buildPublicMetadata({
  title: "AI Music Generator",
  description:
    "Generate complete Khmer and modern studio songs with vocals and instrumentation using MusicKH AI.",
  path: "/ai-music-generator",
});

export default function Page() {
  return <CreateToolLandingView slug="ai-music-generator" />;
}
