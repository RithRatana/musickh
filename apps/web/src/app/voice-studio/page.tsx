import { buildPublicMetadata } from "@/lib/public-metadata";
import { VoiceStudioHubView } from "@/components/public/VoiceStudioViews";

export const metadata = buildPublicMetadata({
  title: "Khmer Voice Studio",
  description:
    "Authorized full-song Khmer AI song covers with studio voice models, custom reference singing, and automated instrumental remixing.",
  path: "/voice-studio",
});

export default function VoiceStudioPage() {
  return <VoiceStudioHubView />;
}
