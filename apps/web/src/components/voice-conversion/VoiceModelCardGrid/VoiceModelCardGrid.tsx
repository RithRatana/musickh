"use client";

import React from "react";
import { Check, Mic2 } from "lucide-react";
import styles from "./VoiceModelCardGrid.module.css";

export interface VoiceModelCardItem {
  id: string;
  name: string;
  description?: string;
  avatar_url?: string | null;
  availability_status?: "active" | "maintenance" | "disabled";
  model_type: string;
  language: string;
  license_type: string;
}

interface VoiceModelCardGridProps {
  models: VoiceModelCardItem[];
  selectedModelId: string;
  onSelect: (modelId: string) => void;
  isKm: boolean;
  formatLicenseLabel: (licenseType: string, isKm: boolean) => string;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AI";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function VoiceModelCardGrid({
  models,
  selectedModelId,
  onSelect,
  isKm,
  formatLicenseLabel,
}: VoiceModelCardGridProps) {
  if (models.length === 0) return null;

  return (
    <div className={styles.grid} role="radiogroup" aria-label={isKm ? "ជ្រើសរើសម៉ូដែលសំឡេង" : "Select voice model"}>
      {models.map((model) => {
        const unavailable =
          model.availability_status === "maintenance" || model.availability_status === "disabled";
        const selected = model.id === selectedModelId;
        const statusText =
          model.availability_status === "maintenance"
            ? isKm
              ? "ថែទាំ"
              : "Maintenance"
            : unavailable
              ? isKm
                ? "មិនអាចប្រើបាន"
                : "Unavailable"
              : isKm
                ? "សកម្ម"
                : "Active";

        return (
          <button
            key={model.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={unavailable}
            onClick={() => onSelect(model.id)}
            className={`${styles.card} ${selected ? styles.cardSelected : ""} ${
              unavailable ? styles.cardDisabled : ""
            }`}
          >
            <div className={styles.cardTop}>
              <span className={`${styles.avatar} ${selected ? styles.avatarSelected : ""}`}>
                {model.avatar_url ? (
                  <img src={model.avatar_url} alt={model.name} className={styles.avatarImg} />
                ) : (
                  initials(model.name)
                )}
              </span>

              <div className={styles.identity}>
                <div className={styles.name} title={model.name}>
                  {model.name}
                </div>
                <div className={styles.meta}>
                  {model.language} · {formatLicenseLabel(model.license_type, isKm)}
                </div>
              </div>

              {selected && (
                <span className={styles.checkBadge} aria-hidden="true">
                  <Check className="h-3 w-3" />
                </span>
              )}
            </div>

            <div className={styles.footer}>
              <span className={styles.pill}>
                <Mic2 className="h-2.5 w-2.5" />
                {model.model_type}
              </span>
              <span
                className={`${styles.pill} ${
                  unavailable ? styles.statusUnavailable : styles.statusActive
                }`}
              >
                {statusText}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
