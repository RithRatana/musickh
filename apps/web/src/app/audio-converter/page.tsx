import { buildPublicMetadata } from "@/lib/public-metadata";
import { AudioToolLandingView } from "@/components/public/AudioToolLandingView";

export const metadata = buildPublicMetadata({
  title: "Audio Converter | បម្លែងទម្រង់ឯកសារសំឡេង",
  description:
    "Convert audio files cleanly across WAV, MP3, FLAC, M4A, and OGG with high bitrate support in MusicKH AI Studio.",
  path: "/audio-converter",
});

export default function AudioConverterPage() {
  return <AudioToolLandingView slug="audio-converter" />;
}
