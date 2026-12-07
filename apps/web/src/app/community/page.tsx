import type { Metadata } from "next";
import { CommunityView } from "@/components/public/CommunityView";

export const metadata: Metadata = {
  title: "Community | សហគមន៍ MusicKH AI",
  description:
    "Connect with the MusicKH AI creator community, read official platform announcements, and explore our consent-first creator guidelines.",
  alternates: {
    canonical: "/community",
  },
};

export default function CommunityPage() {
  return <CommunityView />;
}
