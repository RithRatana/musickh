"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import styles from "./HomepageDiscoverTrending.module.css";

export interface PublicAnnouncementItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  created_at: string;
}

export interface HomepageDiscoverTrendingProps {
  isKm: boolean;
  loading: boolean;
  error: string | null;
  items: PublicAnnouncementItem[];
}

export function HomepageDiscoverTrending({ isKm, loading, error, items }: HomepageDiscoverTrendingProps) {
  return (
    <section className={styles.section}>
      <div className={styles.headerRow}>
        <div>
          <p className={styles.eyebrow}>{isKm ? "រុករក និងនិន្នាការ" : "Discover Trending"}</p>
          <h2 className={styles.title}>
            {isKm ? "ការចេញផ្សាយ និងបច្ចុប្បន្នភាពផ្លូវការ" : "Official Releases & Featured Updates"}
          </h2>
        </div>
        <Link href="/discover" className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold">
          <span>{isKm ? "ទៅកាន់ Discover" : "Open Discover"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className={styles.stateBox}>
          {isKm ? "កំពុងផ្ទុកទិន្នន័យពី Backend..." : "Loading live updates from backend..."}
        </div>
      ) : error ? (
        <div className={styles.stateBox}>{error}</div>
      ) : items.length === 0 ? (
        <div className={styles.stateBox}>
          {isKm
            ? "មិនទាន់មានការចេញផ្សាយសាធារណៈថ្មីៗពី Backend នៅឡើយទេ។ សូមចូលទៅកាន់ Discover ដើម្បីមើលគំរូរចនាប័ទ្ម។"
            : "No public releases are published yet from the backend. Browse style blueprints in Discover."}
        </div>
      ) : (
        <div className={styles.grid}>
          {items.map((item) => (
            <article key={item.id} className={styles.card}>
              <div className={styles.badgeRow}>
                <span className={styles.badge}>{item.category}</span>
                {item.created_at && (
                  <span className="text-[var(--text-muted)] tabular-nums">
                    {new Date(item.created_at).toLocaleDateString(isKm ? "km-KH" : "en-US")}
                  </span>
                )}
              </div>
              <h3 className={styles.cardTitle}>{item.title}</h3>
              <p className={styles.cardDesc}>{item.description}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
