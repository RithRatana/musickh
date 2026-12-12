"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import styles from "./AdminKpiCard.module.css";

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
  tone = "text-[#F5F3FF]",
  icon: Icon,
  href,
}: AdminKpiCardProps) {
  const body = (
    <div className={`admin-panel ${styles.card}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`${styles.label} truncate`}>{label}</span>
        {Icon ? (
          <Icon className={styles.icon} />
        ) : href ? (
          <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-secondary)] shrink-0" />
        ) : null}
      </div>
      <div className={`${styles.value} ${tone}`}>{value}</div>
      {sub && <div className={`${styles.sub} truncate`}>{sub}</div>}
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
