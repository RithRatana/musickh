import type { Metadata } from "next";
import { HomepageView } from "@/components/public/HomepageView";
import { getProductionSiteUrl } from "@/lib/site-url";

const title = "MusicKH AI – AI Music Creation & Khmer Voice Studio";
const description =
  "Create original music with AI, generate Khmer songs, transform vocals with authorized voice models, and separate vocals and instrumentals. Welcome to MusicKH AI.";
const productionSiteUrl = getProductionSiteUrl();
const logoUrl = productionSiteUrl ? new URL("/logo.png?v=2", productionSiteUrl) : undefined;

export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    title,
    description,
    siteName: "MusicKH AI",
    ...(productionSiteUrl ? { url: productionSiteUrl } : {}),
    ...(logoUrl
      ? {
          images: [
            {
              url: logoUrl,
              width: 1024,
              height: 512,
              alt: "MusicKH AI logo",
            },
          ],
        }
      : {}),
  },
  twitter: {
    card: logoUrl ? "summary_large_image" : "summary",
    title,
    description,
    ...(logoUrl ? { images: [logoUrl] } : {}),
  },
};

export default function LandingPage() {
  return <HomepageView />;
}
