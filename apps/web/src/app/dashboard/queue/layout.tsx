import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Job Queue | Studio",
  description: "Monitor active AI music and voice conversion jobs.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
