import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "My Subscription | Studio",
  description: "Review your MusicKH AI Studio plan and account status.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
