import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Help & Support | Studio",
  description: "Get support and submit feedback for MusicKH AI Studio.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
