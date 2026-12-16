import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Studio Home | Studio",
  description: "MusicKH AI Studio workspace overview and recent creations.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
