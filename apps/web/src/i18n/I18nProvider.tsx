"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import en from "./en.json";
import km from "./km.json";

export type Locale = "en" | "km";
type Dict = typeof en;

interface I18nContextValue {
  locale: Locale;
  isSwitching: boolean;
  setLocale: (loc: Locale) => void;
  t: (path: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);
const DICTS: Record<Locale, Dict> = { en, km };
const LOCALE_COOKIE = "kh_locale";

function persistLocale(loc: Locale) {
  try {
    localStorage.setItem(LOCALE_COOKIE, loc);
  } catch {
    // ignore storage restrictions
  }
  try {
    const isProdDomain =
      typeof window !== "undefined" &&
      (window.location.hostname === "musickh.com" ||
        window.location.hostname.endsWith(".musickh.com"));
    const domainPart = isProdDomain ? "; domain=.musickh.com" : "";
    const securePart =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; secure"
        : "";
    document.cookie = `${LOCALE_COOKIE}=${loc}; path=/; max-age=31536000; samesite=lax${domainPart}${securePart}`;
  } catch {
    // ignore cookie restrictions
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = loc;
  }
}

export function I18nProvider({
  children,
  initialLocale = "en",
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [isSwitching, setIsSwitching] = useState(false);
  const fadeInTimerRef = useRef<number | null>(null);

  // Keep client locale in sync with route-driven SSR initialLocale (e.g. `/` vs `/kh`)
  useEffect(() => {
    setLocaleState(initialLocale);
    persistLocale(initialLocale);
  }, [initialLocale]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    const timerRef = fadeInTimerRef;
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const setLocale = useCallback(
    (loc: Locale) => {
      if (loc === locale) return;

      if (fadeInTimerRef.current) window.clearTimeout(fadeInTimerRef.current);

      // Freeze all CSS animations & transitions globally during locale swap
      // so no button, card, or layout section jumps or replays entrance animations.
      if (typeof document !== "undefined") {
        document.documentElement.classList.add("locale-no-anim");
      }

      setIsSwitching(false);
      setLocaleState(loc);
      persistLocale(loc);

      fadeInTimerRef.current = window.setTimeout(() => {
        if (typeof document !== "undefined") {
          document.documentElement.classList.remove("locale-no-anim");
        }
      }, 260);
    },
    [locale]
  );

  const t = useCallback(
    (path: string): string => {
      const parts = path.split(".");
      let cur: unknown = DICTS[locale];
      for (const p of parts) {
        if (cur && typeof cur === "object" && p in cur) {
          cur = (cur as Record<string, unknown>)[p];
        } else {
          return path;
        }
      }
      return typeof cur === "string" ? cur : path;
    },
    [locale]
  );

  return (
    <I18nContext.Provider value={{ locale, isSwitching, setLocale, t }}>
      <div
        data-locale={locale}
        className={`locale-transition-root ${isSwitching ? "locale-switching" : ""}`}
      >
        {children}
      </div>
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
