import type { Metadata } from "next";
import { HelpHubView } from "@/components/public/HelpViews";

export const metadata: Metadata = {
  title: "Help Center",
  description:
    "Get help with MusicKH AI studio documentation, frequently asked questions, credit guidelines, and support channels.",
};

export default function HelpPage() {
  return <HelpHubView />;
}
