"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export interface AdminKpiCardProps {
  label: string;
  value: string | number;
  sub?: string;
  tone?: string;
  icon?: React.ComponentType<{ className?: string }>;
  href?: string;
}

export function AdminKpiCard({
  label,
  value,
  sub,
  tone = "text-[#171717]",
  icon: Icon,
  href,
}: AdminKpiCardProps) {
  const body = (
    <div className="admin-panel rounded-xl p-4 h-full flex flex-col justify-between gap-2 transition hover:border-[#EC168C]/40">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#737373] truncate">{label}</span>
        {Icon ? (
          <Icon className="h-4 w-4 text-[#EC168C]/80 shrink-0" />
        ) : href ? (
          <ArrowUpRight className="h-3.5 w-3.5 text-[#737373] shrink-0" />
        ) : null}
      </div>
      <div className={`text-2xl font-extrabold tabular-nums ${tone}`}>{value}</div>
      {sub && <div className="text-[11px] text-[#737373] truncate">{sub}</div>}
    </div>
  );

  return href ? (
    <Link href={href} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}
