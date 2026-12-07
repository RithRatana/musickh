"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { LandingNavbar } from "@/components/LandingNavbar";
import { PublicFooter } from "@/components/PublicFooter";
import { useI18n } from "@/i18n/I18nProvider";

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
    <div className="public-shell-layout min-h-screen flex flex-col bg-white text-[#171717] relative overflow-x-clip">
      <LandingNavbar />

      <main
        key={locale}
        className="relative flex-1 site-container pt-[100px] lg:pt-[116px] pb-12 section-stack cascade-children"
      >
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#737373]">
            <Link href="/" className="hover:text-[#171717] transition-colors">
              {isKm ? "ទំព័រដើម" : "Home"}
            </Link>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={`${crumb.labelEn}-${idx}`}>
                  <ChevronRight className="h-3.5 w-3.5 text-[#A1A1AA] shrink-0" />
                  {crumb.href && !isLast ? (
                    <Link href={crumb.href} className="hover:text-[#171717] transition-colors">
                      {isKm ? crumb.labelKm : crumb.labelEn}
                    </Link>
                  ) : (
                    <span className="font-semibold text-[#EC168C]">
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
