import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Credits & Usage | Studio",
  description: "Track your MusicKH AI Studio credit balance and usage.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
