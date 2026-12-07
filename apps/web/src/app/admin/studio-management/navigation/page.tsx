"use client";

import React from "react";
import { AdminShell } from "@/components/AdminShell";
import { AdminStudioNavigationManager } from "@/components/AdminStudioNavigationManager";

export default function AdminStudioNavigationPage() {
  return (
    <AdminShell>
      <AdminStudioNavigationManager />
    </AdminShell>
  );
}
