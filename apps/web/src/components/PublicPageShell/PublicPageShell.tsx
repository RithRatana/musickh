"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { LandingNavbar } from "@/components/LandingNavbar";
import { PublicFooter } from "@/components/PublicFooter";
import { useI18n } from "@/i18n/I18nProvider";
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

export function PublicPageShell({ breadcrumbs, children }: PublicPageShellProps) {
  const { locale } = useI18n();
  const isKm = locale === "km";

  return (
    <div className={`public-shell-layout ${styles.shell}`}>
      <LandingNavbar />

      <main
        key={locale}
        className={`relative flex-1 site-container pt-[100px] lg:pt-[116px] pb-12 section-stack ${styles.cascadeMain}`}
      >
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
            <Link href="/" className={styles.breadcrumbLink}>
              {isKm ? "ទំព័រដើម" : "Home"}
            </Link>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={`${crumb.labelEn}-${idx}`}>
                  <ChevronRight className="h-3.5 w-3.5 text-[var(--text-subtle)] shrink-0" />
                  {crumb.href && !isLast ? (
                    <Link href={crumb.href} className={styles.breadcrumbLink}>
                      {isKm ? crumb.labelKm : crumb.labelEn}
                    </Link>
                  ) : (
                    <span className={styles.breadcrumbActive}>
                      {isKm ? crumb.labelKm : crumb.labelEn}
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        )}

        {children}
      </main>

      <PublicFooter />
    </div>
  );
}
