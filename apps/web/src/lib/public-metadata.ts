import type { Metadata } from "next";

export interface PublicMetadataInput {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
}

/**
 * Builds complete, non-inherited SEO metadata for Public Website pages
 * so root layout OpenGraph/Twitter fields never override page-specific metadata.
 */
export function buildPublicMetadata({
  title,
  description,
  path,
  keywords,
}: PublicMetadataInput): Metadata {
  return {
    title,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: {
      canonical: path,
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      type: "website",
      title,
      description,
      url: path,
      siteName: "MusicKH AI",
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: `${title} — MusicKH AI`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/opengraph-image"],
    },
  };
}
