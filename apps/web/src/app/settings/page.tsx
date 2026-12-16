import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { StudioSettingsView } from "@/components/StudioSettingsView";

export const metadata: Metadata = {
  title: "Account Security | Studio",
  description: "Manage your MusicKH AI Studio password and active devices.",
  robots: { index: false, follow: false },
};

export default function StudioSettingsPage() {
  return <AppShell><StudioSettingsView section="security" /></AppShell>;
}
