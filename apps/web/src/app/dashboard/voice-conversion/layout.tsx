import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Voice Conversion | Studio",
  description: "AI Voice Conversion & 100% original copyright-free remix studio.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
