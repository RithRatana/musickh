import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Batch Generation | Studio",
  description: "Generate multiple AI music variations in one batch.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
