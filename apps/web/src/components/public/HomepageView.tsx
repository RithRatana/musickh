"use client";

import React, { useEffect, useState } from "react";
import { LandingNavbar } from "@/components/LandingNavbar";
import { PublicFooter } from "@/components/PublicFooter";
import { HomepageHero } from "@/components/public/homepage/HomepageHero";
import { HomepageReveal } from "@/components/public/homepage/HomepageReveal";
import { HomepageStudioFeatures } from "@/components/public/homepage/HomepageStudioFeatures";
import { HomepageExploreMusic } from "@/components/public/homepage/HomepageExploreMusic";
import {
  HomepageDiscoverTrending,
  type PublicAnnouncementItem,
} from "@/components/public/homepage/HomepageDiscoverTrending";
import { HomepageCommunitySection } from "@/components/public/homepage/HomepageCommunitySection";
import { HomepageHowItWorks } from "@/components/public/homepage/HomepageHowItWorks";
import { HomepageWhySection } from "@/components/public/homepage/HomepageWhySection";
import { HomepageFaq } from "@/components/public/homepage/HomepageFaq";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";
import { useStudioHref } from "@/lib/use-site-urls";
import styles from "./HomepageView.module.css";

export function HomepageView() {
  const { locale, t } = useI18n();
  const isKm = locale === "km";
  const studioHomeHref = useStudioHref("/");

  const [announcements, setAnnouncements] = useState<PublicAnnouncementItem[]>([]);
  const [loadingAnnouncements, setLoadingAnnouncements] = useState(true);
  const [announcementsError, setAnnouncementsError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingAnnouncements(true);
    setAnnouncementsError(null);
    apiFetch<{ items?: PublicAnnouncementItem[] }>("/public/announcements?limit=6")
      .then((res) => {
        if (active) {
          setAnnouncements(Array.isArray(res?.items) ? res.items : []);
        }
      })
      .catch(() => {
        if (active) {
          setAnnouncements([]);
          setAnnouncementsError(
            isKm
              ? "មិនអាចផ្ទុកការអាប់ដេតពី Backend បានទេនៅពេលនេះ។"
              : "Unable to load live backend updates right now."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingAnnouncements(false);
      });
    return () => {
      active = false;
    };
  }, [isKm]);

  return (
    <div className="public-shell-layout min-h-screen overflow-x-clip bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <LandingNavbar />
      <main className={`relative site-container pt-[104px] pb-16 sm:pt-[120px] ${styles.cascadeMain}`}>
        <HomepageHero
          isKm={isKm}
          title={t("landing.heroTitle")}
          subtitle={t("landing.heroSubtitle")}
          studioHref={studioHomeHref}
        />
        <HomepageReveal>
          <HomepageStudioFeatures isKm={isKm} />
        </HomepageReveal>
        <HomepageReveal>
          <HomepageExploreMusic isKm={isKm} />
        </HomepageReveal>
        <HomepageReveal>
          <HomepageDiscoverTrending
            isKm={isKm}
            loading={loadingAnnouncements}
            error={announcementsError}
            items={announcements}
          />
        </HomepageReveal>
        <HomepageReveal>
          <HomepageCommunitySection isKm={isKm} />
        </HomepageReveal>
        <HomepageReveal>
          <HomepageHowItWorks isKm={isKm} />
        </HomepageReveal>
        <HomepageReveal>
          <HomepageWhySection isKm={isKm} />
        </HomepageReveal>
        <HomepageReveal>
          <HomepageFaq isKm={isKm} />
        </HomepageReveal>
      </main>
      <PublicFooter />
    </div>
  );
}
