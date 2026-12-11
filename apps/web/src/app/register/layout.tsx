import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create a MusicKH AI account to start generating Khmer songs and AI audio productions.",
  robots: { index: false, follow: false },
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
