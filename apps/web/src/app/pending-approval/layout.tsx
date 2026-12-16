import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Account Pending Approval",
  description: "Your MusicKH AI account is currently pending administrator review.",
  robots: { index: false, follow: false },
};

export default function PendingApprovalLayout({ children }: { children: React.ReactNode }) {
  return children;
}
