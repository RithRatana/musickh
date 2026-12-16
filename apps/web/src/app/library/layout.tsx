import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "My Songs | Studio",
  description: "Browse, play, and manage your generated AI songs.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
