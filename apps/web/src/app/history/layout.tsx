import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Generation History | Studio",
  description: "Review your past AI music and audio generation jobs.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
