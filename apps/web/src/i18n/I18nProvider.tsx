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
      if (timerRef.current) window.cancelAnimationFrame(timerRef.current);
    };
  }, []);

  const setLocale = useCallback(
    (loc: Locale) => {
      if (loc === locale) return;

      if (fadeInTimerRef.current) {
        window.cancelAnimationFrame(fadeInTimerRef.current);
      }

      const scrollX = typeof window !== "undefined" ? window.scrollX : 0;
      const scrollY = typeof window !== "undefined" ? window.scrollY : 0;

      // Disable CSS transitions for one paint frame during locale swap
      // so text/sizing updates immediately without bouncing or restarting keyframes.
      if (typeof document !== "undefined") {
        document.documentElement.classList.add("locale-no-anim");
      }

      setIsSwitching(false);
      setLocaleState(loc);
      persistLocale(loc);

      if (typeof window !== "undefined") {
        fadeInTimerRef.current = window.requestAnimationFrame(() => {
          fadeInTimerRef.current = window.requestAnimationFrame(() => {
            if (
              Math.abs(window.scrollX - scrollX) > 2 ||
              Math.abs(window.scrollY - scrollY) > 2
            ) {
              window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" as ScrollBehavior });
            }
            document.documentElement.classList.remove("locale-no-anim");
          });
        });
      }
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
