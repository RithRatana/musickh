import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Personal Information | Studio",
  description: "Manage your MusicKH AI Studio profile and credit ledger.",
  robots: { index: false, follow: false },
};

export default function StudioRouteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
