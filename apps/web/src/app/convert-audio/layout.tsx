import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Audio Converter | Studio",
  description: "Convert audio tracks between MP3, WAV, and FLAC.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
