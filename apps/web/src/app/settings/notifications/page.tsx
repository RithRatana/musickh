import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { StudioSettingsView } from "@/components/StudioSettingsView";

export const metadata: Metadata = {
  title: "Notifications | Studio",
  description: "View recent notifications from MusicKH AI Studio.",
  robots: { index: false, follow: false },
};

export default function StudioSettingsPage() {
  return <AppShell><StudioSettingsView section="notifications" /></AppShell>;
}
