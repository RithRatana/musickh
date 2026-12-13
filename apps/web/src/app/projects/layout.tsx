import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Projects | Studio",
  description: "Manage multi-track MusicKH AI studio projects.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
