import type { Metadata } from "next";
import React, { Suspense } from "react";
import { cookies, headers } from "next/headers";
import { Kantumruy_Pro, Manrope } from "next/font/google";
import { ThemeProvider } from "@/components/ThemeProvider";
import { I18nProvider, type Locale } from "@/i18n/I18nProvider";
import { ToastProvider } from "@/components/ToastProvider";
import { PlayerProvider } from "@/components/AudioPlayer";
import { RouteProgressBar } from "@/components/RouteProgressBar";
import { getProductionSiteUrl, OFFICIAL_DOMAINS } from "@/lib/site-url";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
  preload: true,
});

const kantumruyPro = Kantumruy_Pro({
  subsets: ["khmer", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-kantumruy-pro",
  display: "swap",
  preload: true,
});

const title = "MusicKH AI – AI Music Creation & Khmer Voice Studio";
const description =
  "Create original music with AI, generate Khmer songs, transform vocals with authorized voice models, and separate vocals and instrumentals. Welcome to MusicKH AI.";
const productionSiteUrl = getProductionSiteUrl();

export const metadata: Metadata = {
  metadataBase: productionSiteUrl ?? new URL("https://app.musickh.com"),
  alternates: { canonical: "/" },
  title: {
    default: title,
    template: "%s | MusicKH AI",
  },
  description,
  applicationName: "MusicKH AI",
  keywords: [
    "MusicKH AI",
    "AI music creation",
    "Khmer songs",
    "Khmer voice studio",
    "AI music generator",
    "authorized voice models",
    "vocal separation",
  ],
  authors: [{ name: "MusicKH AI" }],
  openGraph: {
    type: "website",
    title,
    description,
    siteName: "MusicKH AI",
    ...(productionSiteUrl ? { url: productionSiteUrl } : {}),
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const routeLocale = headerStore.get("x-musickh-locale");
  const rawLocale = cookieStore.get("kh_locale")?.value;
  const initialLocale: Locale =
    routeLocale === "en" || routeLocale === "km"
      ? routeLocale
      : rawLocale === "en" || rawLocale === "km"
        ? rawLocale
        : "en";
  const rawAdminTheme = cookieStore.get("kh_admin_theme")?.value;
  const initialAdminTheme = rawAdminTheme === "light" ? "light" : "dark";
  const rawWebTheme = cookieStore.get("kh_web_theme")?.value;
  const initialWebTheme = rawWebTheme === "light" ? "light" : "dark";
  const siteUrlString = (productionSiteUrl ?? new URL("https://app.musickh.com")).toString().replace(/\/$/, "");
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "MusicKH AI",
        url: siteUrlString,
        logo: `${siteUrlString}/logo.png`,
      },
      {
        "@type": "SoftwareApplication",
        name: "MusicKH AI Studio",
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Web",
        url: siteUrlString,
        description,
      },
    ],
  };

  return (
    <html
      lang={initialLocale}
      data-admin-theme-pref={initialAdminTheme}
      suppressHydrationWarning
      className={`${manrope.variable} ${kantumruyPro.variable}${initialWebTheme === "dark" ? " dark" : ""}`}
    >
      <body className="bg-white text-[#171717] antialiased selection:bg-[#EC168C]/15 selection:text-[#171717]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <ThemeProvider attribute="class" defaultTheme={initialWebTheme} enableSystem={false}>
          <I18nProvider initialLocale={initialLocale}>
            <ToastProvider>
              <Suspense fallback={null}>
                <RouteProgressBar />
              </Suspense>
              <PlayerProvider>{children}</PlayerProvider>
            </ToastProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
