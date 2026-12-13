"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import styles from "./AuthShell.module.css";

export function localizeAuthHref(href: string, isKm: boolean): string {
  if (!isKm || !href.startsWith("/")) return href;
  if (href === "/kh" || href.startsWith("/kh/")) return href;
  return href === "/" ? "/kh" : `/kh${href}`;
}

export interface AuthShellProps {
  title: string;
  subtitle: string;
  badge?: React.ReactNode;
  errorMessage?: string;
  footer: React.ReactNode;
  footerCentered?: boolean;
  children: React.ReactNode;
}

export function AuthShell({
  title,
  subtitle,
  badge,
  errorMessage,
  footer,
  footerCentered = false,
  children,
}: AuthShellProps) {
  const { locale, setLocale } = useI18n();
  const pathname = usePathname() || "/";
  const isKm = locale === "km";

  const handleToggleLocale = () => {
    const nextLocale = isKm ? "en" : "km";
    setLocale(nextLocale);

    // Sync `/kh` URL prefix instantly on client without triggering a full RSC network round-trip.
    if (typeof window !== "undefined") {
      const host = window.location.hostname.toLowerCase();
      const usesKhPrefix =
        host === "app.musickh.com" ||
        host === "localhost" ||
        host === "app.localhost" ||
        host === "127.0.0.1";
      if (usesKhPrefix) {
        const normalized =
          pathname === "/kh" ? "/" : pathname.replace(/^\/kh(?=\/)/, "") || "/";
        const nextPath =
          nextLocale === "km"
            ? normalized === "/"
              ? "/kh"
              : `/kh${normalized}`
            : normalized;
        const suffix = `${window.location.search}${window.location.hash}`;
        window.history.replaceState(null, "", `${nextPath}${suffix}`);
      }
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <button
          type="button"
          onClick={handleToggleLocale}
          title={isKm ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
          className={styles.localeBtn}
          aria-label={isKm ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
        >
          {isKm ? (
            <svg className={styles.localeFlag} viewBox="0 0 24 16" aria-hidden="true">
              <rect width="24" height="16" fill="#032EA1" />
              <rect y="4" width="24" height="8" fill="#E00025" />
              <path
                fill="#FFFFFF"
                d="M7.6 10.8H16.4V10.0H15.6V9.1H14.5V7.4L13.9 6.3L13.3 7.4V8.8H12.8V6.5L12 5.1L11.2 6.5V8.8H10.7V7.4L10.1 6.3L9.5 7.4V9.1H8.4V10.0H7.6Z"
              />
            </svg>
          ) : (
            <svg className={styles.localeFlag} viewBox="0 0 24 16" aria-hidden="true">
              <rect width="24" height="16" fill="#012169" />
              <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
              <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
              <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="5" />
              <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
            </svg>
          )}
          <span>{isKm ? "ខ្មែរ" : "EN"}</span>
        </button>

        <div className={styles.header}>
          <Link href={localizeAuthHref("/", isKm)} className={styles.logoLink}>
            <img
              src="/logo.png"
              alt="MusicKH AI"
              width={240}
              height={120}
              className={styles.logoImg}
            />
          </Link>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.subtitle}>{subtitle}</p>
          {badge && <div className={styles.badge}>{badge}</div>}
        </div>

        {errorMessage && (
          <div role="alert" className={styles.errorAlert}>
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {children}

        <div className={`${styles.footer} ${footerCentered ? styles.footerCenter : ""}`}>
          {footer}
        </div>
      </div>
    </div>
  );
}

export { styles as authStyles };
