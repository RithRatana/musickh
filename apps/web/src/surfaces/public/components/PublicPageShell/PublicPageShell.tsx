"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { LandingNavbar } from "@/surfaces/public/components/LandingNavbar";
import { PublicFooter } from "@/surfaces/public/components/PublicFooter";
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

      <main key={locale} className={`site-container section-stack cascade-children ${styles.main}`}>
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
            <Link href="/" className={styles.breadcrumbLink}>
              {isKm ? "ទំព័រដើម" : "Home"}
            </Link>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={`${crumb.labelEn}-${idx}`}>
                  <ChevronRight aria-hidden="true" className={styles.breadcrumbSeparator} />
                  {crumb.href && !isLast ? (
                    <Link href={crumb.href} className={styles.breadcrumbLink}>
                      {isKm ? crumb.labelKm : crumb.labelEn}
                    </Link>
                  ) : (
                    <span aria-current="page" className={styles.breadcrumbCurrent}>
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
