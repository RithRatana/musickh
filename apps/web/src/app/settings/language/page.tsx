import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { StudioSettingsView } from "@/components/StudioSettingsView";

export const metadata: Metadata = {
  title: "Language | Studio",
  description: "Choose your preferred display language in MusicKH AI Studio.",
  robots: { index: false, follow: false },
};

export default function StudioSettingsPage() {
  return <AppShell><StudioSettingsView section="language" /></AppShell>;
}
