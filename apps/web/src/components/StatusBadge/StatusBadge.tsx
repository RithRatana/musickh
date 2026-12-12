"use client";

import React from "react";
import { useI18n } from "@/i18n/I18nProvider";
import styles from "./StatusBadge.module.css";

export function StatusBadge({
  status,
  progress,
}: {
  status: string;
  progress?: number;
  tone?: "studio" | "admin";
}) {
  const { t } = useI18n();

  const toneClassMap: Record<string, { badge: string; dot: string }> = {
    queued: { badge: styles.queued, dot: styles.dotNeutral },
    processing: { badge: styles.processing, dot: styles.dotGold },
    completed: { badge: styles.completed, dot: styles.dotSuccess },
    failed: { badge: styles.failed, dot: styles.dotDanger },
    cancelled: { badge: styles.cancelled, dot: styles.dotNeutral },
  };

  const current = toneClassMap[status] || toneClassMap.queued;
  const translated = t(`common.${status}`);
  const label = translated !== `common.${status}` ? translated : status;

  return (
    <span className={`${styles.badge} ${current.badge}`}>
      <span className={styles.dotWrapper}>
        {status === "processing" && (
          <span
            className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${styles.dotGold}`}
          />
        )}
        <span className={`${styles.dot} ${current.dot}`} />
      </span>
      <span className="capitalize">{label}</span>
      {status === "processing" && typeof progress === "number" && (
        <span className="tabular-nums opacity-85">({progress}%)</span>
      )}
    </span>
  );
}
