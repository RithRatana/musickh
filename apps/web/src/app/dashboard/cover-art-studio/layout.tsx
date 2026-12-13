import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Cover Art Studio | Studio",
  description: "Design, crop, and attach album cover art to your tracks.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
