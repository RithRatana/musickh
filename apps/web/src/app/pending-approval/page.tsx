"use client";

import React from "react";
import Link from "next/link";
import { Clock, LogOut, ShieldCheck } from "lucide-react";
import { apiFetch, setAccessToken, setCsrfToken } from "@/lib/api";
import { getAppDestination } from "@/lib/site-url";
import { useI18n } from "@/i18n/I18nProvider";

export default function PendingApprovalPage() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const handleLogout = async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
      setAccessToken("");
      setCsrfToken("");
    } catch {
      // ignore
    }
    window.location.replace(getAppDestination("/"));
  };

  return (
    <div className="min-h-screen bg-[#080B1A] text-[#FAFAFA] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl border border-[#252D5C] bg-[#121733] p-8 text-center space-y-5 shadow-2xl">
        <div className="mx-auto h-12 w-12 rounded-xl border border-[#B026FF]/35 bg-[#B026FF]/15 text-[#B026FF] flex items-center justify-center">
          <Clock className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D896FF]">
            {isKm ? "ស្ថានភាពគណនី" : "ACCOUNT APPROVAL REQUIRED"}
          </p>
          <h1 className="text-xl font-bold">
            {isKm ? "គណនីរបស់អ្នកកំពុងរង់ចាំការអនុម័ត" : "Your Account Is Pending Approval"}
          </h1>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">
            {isKm
              ? "គណនីរបស់អ្នកត្រូវបានបង្កើតដោយជោគជ័យ ប៉ុន្តែត្រូវការការអនុម័តពីអ្នកគ្រប់គ្រងមុនពេលប្រើប្រាស់ឧបករណ៍ AI ក្នុង Studio។"
              : "Your account has been created, but an administrator must approve your account before you can run protected AI music and voice tools."}
          </p>
        </div>

        <div className="rounded-xl border border-[#252D5C] bg-[#111116] p-3.5 flex items-center gap-2.5 text-left text-xs text-[#A1A1AA]">
          <ShieldCheck className="h-4 w-4 text-[#B026FF] shrink-0" />
          <span>
            {isKm
              ? "ការអនុម័តគណនីត្រូវបានផ្ទៀងផ្ទាត់នៅលើម៉ាស៊ីនមេ ដើម្បីធានាសុវត្ថិភាពវេទិកា។"
              : "Account approval is enforced server-side to protect AI compute and platform security."}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Link
            href="/support"
            className="flex-1 inline-flex h-10 items-center justify-center rounded-xl border border-[#252D5C] bg-[#192044] text-xs font-semibold text-[#FAFAFA] hover:bg-[#252D5C] transition"
          >
            {isKm ? "ទាក់ទងជំនួយ" : "Contact Support"}
          </Link>
          <Link
            href="/login"
            onClick={() => {
              setAccessToken("");
              setCsrfToken("");
            }}
            className="flex-1 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#B026FF] hover:bg-[#8A12D6] text-xs font-semibold text-white transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{isKm ? "ត្រឡប់ទៅចូលគណនី" : "Back to Sign In"}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
