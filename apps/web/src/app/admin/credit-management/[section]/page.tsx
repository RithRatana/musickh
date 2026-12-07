"use client";

import React from "react";
import { useParams } from "next/navigation";
import { AdminCreditManagementView, type AdminCreditSection } from "@/components/AdminCreditManagementView";

export default function AdminCreditSectionPage() {
  const params = useParams<{ section: string }>();
  const raw = params?.section || "overview";
  const section: AdminCreditSection =
    raw === "adjust" || raw === "ledger" || raw === "pricing" ? raw : "overview";
  return <AdminCreditManagementView section={section} />;
}
