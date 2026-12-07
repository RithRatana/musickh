"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type ThemeMode = "dark" | "light" | "system";

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  setTheme: () => {},
});

export function ThemeProvider({
  children,
  defaultTheme = "dark",
}: {
  children: React.ReactNode;
  attribute?: string;
  defaultTheme?: string;
  enableSystem?: boolean;
}) {
  const [theme, setThemeState] = useState<"dark" | "light" | "system">(
    defaultTheme === "light" || defaultTheme === "system" ? defaultTheme : "dark"
  );

  useEffect(() => {
    let initial: ThemeMode = defaultTheme === "light" || defaultTheme === "system" ? defaultTheme : "dark";
    try {
      const saved = window.localStorage.getItem("musickh_web_theme");
      if (saved === "dark" || saved === "light" || saved === "system") {
        initial = saved;
      }
    } catch {
      // ignore storage errors
    }

    setThemeState(initial);
  }, [defaultTheme]);

  useEffect(() => {
    const applyTheme = () => {
      const isDark = theme === "dark" ||
        (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.classList.toggle("dark", isDark);
    };
    applyTheme();
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener?.("change", applyTheme);
    return () => media.removeEventListener?.("change", applyTheme);
  }, [theme]);

  const setTheme = (next: ThemeMode) => {
    const normalized = next;
    setThemeState(normalized);
    const isDark = normalized === "dark" ||
      (normalized === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", isDark);
    try {
      window.localStorage.setItem("musickh_web_theme", normalized);
      document.cookie = `kh_web_theme=${normalized}; path=/; max-age=31536000; samesite=lax`;
    } catch {
      // ignore storage errors
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
