import React from "react";
import { AdminShell } from "@/components/AdminShell";
import { AdminAccountLayoutShell } from "@/components/AdminAccountCenter";

export default function AdminAccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminShell>
      <AdminAccountLayoutShell>{children}</AdminAccountLayoutShell>
    </AdminShell>
  );
}
