import type { Metadata } from "next";
import { PricingView } from "@/components/public/PricingView";

export const metadata: Metadata = {
  title: "Pricing & Plans | តម្លៃ និងកញ្ចប់សេវាកម្ម",
  description:
    "Explore transparent MusicKH AI plans, monthly credits, priority GPU queues, and commercial licensing options for Khmer and AI music creators.",
  alternates: {
    canonical: "/pricing",
  },
};

export default function PricingPage() {
  return <PricingView />;
}
