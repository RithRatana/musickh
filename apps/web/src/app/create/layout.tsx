import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "AI Music Generator | Studio",
  description: "Generate original Khmer and international AI music tracks.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
