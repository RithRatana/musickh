import { buildPublicMetadata } from "@/lib/public-metadata";
import { CreateToolLandingView } from "@/components/public/CreateToolLandingView";

export const metadata = buildPublicMetadata({
  title: "Song Extension",
  description:
    "Extend short musical ideas into full-length songs with consistent tempo and style in MusicKH AI Studio.",
  path: "/song-extension",
});

export default function Page() {
  return <CreateToolLandingView slug="song-extension" />;
}
