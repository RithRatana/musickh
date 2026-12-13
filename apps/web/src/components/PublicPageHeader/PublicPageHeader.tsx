"use client";

import React from "react";
import styles from "./PublicPageHeader.module.css";

export interface PublicPageHeaderProps {
  eyebrow: string;
  icon?: React.ReactNode;
  title: string;
  subtitle: string;
  children?: React.ReactNode;
  showDivider?: boolean;
}

export function PublicPageHeader({
  eyebrow,
  icon,
  title,
  subtitle,
  children,
  showDivider = false,
}: PublicPageHeaderProps) {
  return (
    <section className={`section-enter ${styles.header}`}>
      <div className={styles.inner}>
        <div className={styles.eyebrow}>
          {icon && <span className={styles.eyebrowIcon} aria-hidden="true">{icon}</span>}
          <span>{eyebrow}</span>
        </div>

        <h1 className={styles.title}>{title}</h1>
        <p className={styles.subtitle}>{subtitle}</p>

        {children && <div className={styles.controls}>{children}</div>}
      </div>

      {showDivider && <div className={styles.divider} aria-hidden="true" />}
    </section>
  );
}
