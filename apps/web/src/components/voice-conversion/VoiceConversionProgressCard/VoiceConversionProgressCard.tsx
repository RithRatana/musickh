"use client";

import React from "react";
import { Check } from "lucide-react";
import styles from "./VoiceConversionProgressCard.module.css";

export interface PipelineStageDef {
  key: string;
  labelEn: string;
  labelKm: string;
}

interface VoiceConversionProgressCardProps {
  status: string;
  stage: string;
  progress: number;
  stages: PipelineStageDef[];
  isKm: boolean;
}

export function VoiceConversionProgressCard({
  status,
  stage,
  progress,
  stages,
  isKm,
}: VoiceConversionProgressCardProps) {
  const currentStageIdx = stages.findIndex((s) => s.key === stage);
  const currentStage = stages.find((s) => s.key === stage);
  const displayProgress = Math.max(0, Math.min(100, progress));

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <span className={styles.stageLabel}>
          {status === "processing" && <span className={styles.pulseDot} aria-hidden="true" />}
          <span>
            {currentStage
              ? isKm
                ? currentStage.labelKm
                : currentStage.labelEn
              : stage.replaceAll("_", " ")}
          </span>
        </span>
        <span className={styles.percent}>{displayProgress}%</span>
      </div>

      <div className={styles.track}>
        <div
          className={`${styles.fill} ${status === "failed" ? styles.fillFailed : ""}`}
          style={{ width: `${Math.max(5, displayProgress)}%` }}
        />
      </div>

      <div className={styles.stages}>
        {stages.slice(1, -1).map((st, idx) => {
          const stagePos = idx + 1;
          const done = status === "completed" || currentStageIdx > stagePos;
          const active = currentStageIdx === stagePos && status === "processing";
          return (
            <span
              key={st.key}
              className={`${styles.stageChip} ${
                done ? styles.stageDone : active ? styles.stageActive : ""
              }`}
            >
              {done && <Check className="h-2.5 w-2.5" />}
              <span>{isKm ? st.labelKm : st.labelEn}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
