import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { StudioSettingsView } from "@/components/StudioSettingsView";

export const metadata: Metadata = {
  title: "Audio Settings | Studio",
  description: "Configure playback volume and audio preferences in MusicKH AI Studio.",
  robots: { index: false, follow: false },
};

export default function StudioSettingsPage() {
  return <AppShell><StudioSettingsView section="audio" /></AppShell>;
}
