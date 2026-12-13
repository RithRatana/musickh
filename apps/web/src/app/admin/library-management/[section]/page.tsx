"use client";

import React from "react";
import { useParams } from "next/navigation";
import { AdminLibraryView, type AdminLibrarySection } from "@/components/AdminLibraryView";

export default function AdminLibrarySectionPage() {
  const params = useParams<{ section: string }>();
  const raw = params?.section || "overview";
  const section: AdminLibrarySection =
    raw === "songs" || raw === "playlists" || raw === "trash" ? raw : "overview";
  return <AdminLibraryView section={section} />;
}
