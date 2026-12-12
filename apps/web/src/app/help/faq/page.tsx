import { buildPublicMetadata } from "@/lib/public-metadata";
import { HelpFaqView } from "@/components/public/HelpViews";

export const metadata = buildPublicMetadata({
  title: "Frequently Asked Questions",
  description:
    "Answers to common questions about MusicKH AI voice cloning, audio formats, Demucs separation, credits, and security.",
  path: "/help/faq",
});

export default function HelpFaqPage() {
  return <HelpFaqView />;
}
