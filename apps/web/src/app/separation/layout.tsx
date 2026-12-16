import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Vocal Separator | Studio",
  description: "Separate vocals and instrumental stems with AI.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
