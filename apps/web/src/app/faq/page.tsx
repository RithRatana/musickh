import { buildPublicMetadata } from "@/lib/public-metadata";
import { FaqView } from "@/components/public/FaqView";

export const metadata = buildPublicMetadata({
  title: "FAQ | សំណួរញឹកញាប់",
  description:
    "Frequently asked questions about MusicKH AI — Studio tools, supported audio formats, RVC voice consent rules, credit protection, and account privacy.",
  path: "/faq",
});

export default function FaqPage() {
  return <FaqView />;
}
