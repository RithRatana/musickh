import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Audio Enhancement | Studio",
  description: "Enhance clarity, loudness, and studio mastering quality.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
