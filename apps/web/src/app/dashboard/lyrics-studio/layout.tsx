import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Lyrics Studio | Studio",
  description: "Write, structure, and export Khmer and English song lyrics.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
