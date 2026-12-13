import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Music Editor | Studio",
  description: "Edit, trim, and refine generated AI music tracks.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
