"use client";

import React from "react";
import { LandingNavbar } from "@/components/LandingNavbar";
import { PublicFooter } from "@/components/PublicFooter";
import styles from "./PublicPageShell.module.css";

export interface BreadcrumbItem {
  labelKm: string;
  labelEn: string;
  href?: string;
}

interface PublicPageShellProps {
  breadcrumbs?: BreadcrumbItem[];
  children: React.ReactNode;
}

export function PublicPageShell({ children }: PublicPageShellProps) {
  return (
    <div className={`public-shell-layout ${styles.shell}`}>
      <LandingNavbar />

      <main
        className={`relative flex-1 site-container pt-[88px] lg:pt-[96px] pb-14 section-stack ${styles.cascadeMain}`}
      >
        {children}
      </main>

      <PublicFooter />
    </div>
  );
}
