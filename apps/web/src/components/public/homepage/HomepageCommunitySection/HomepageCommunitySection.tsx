"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Mic2, ShieldCheck, Users } from "lucide-react";
import styles from "./HomepageCommunitySection.module.css";

export function HomepageCommunitySection({ isKm }: { isKm: boolean }) {
  return (
    <section className={styles.section}>
      <div className={styles.panel}>
        <div>
          <p className={styles.eyebrow}>{isKm ? "សហគមន៍ និងអ្នកបង្កើត" : "Community & Creators"}</p>
          <h2 className={styles.title}>
            {isKm ? "សហគមន៍តន្ត្រី AI ដែលផ្ដោតលើការយល់ព្រម" : "Consent-First MusicKH AI Community"}
          </h2>
          <p className={styles.desc}>
            {isKm
              ? "ស្វែងយល់អំពីគោលការណ៍អ្នកបង្កើត បណ្ណាល័យសំឡេងដែលមានការអនុញ្ញាត និងការអាប់ដេតផ្លូវការនៅក្នុងទំព័រ Community។"
              : "Explore MusicKH AI creator guidelines, authorized voice model policies, and official community updates."}
          </p>
          <div className={styles.actions}>
            <Link href="/community" className="btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold">
              <span>{isKm ? "ចូលទៅកាន់ Community" : "Visit Community"}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/voice-library" className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold">
              <span>{isKm ? "បណ្ណាល័យសំឡេង" : "Voice Library"}</span>
            </Link>
          </div>
        </div>

        <div className={styles.infoGrid}>
          <div className={styles.infoCard}>
            <ShieldCheck className="h-5 w-5 text-[#b026ff] shrink-0 mt-0.5" />
            <div>
              <h3 className={styles.infoTitle}>{isKm ? "ការការពារសំឡេងមរតកខ្មែរ" : "Khmer Heritage Protection"}</h3>
              <p className={styles.infoDesc}>
                {isKm
                  ? "គំរូសំឡេងសិល្បករខ្មែរដ៏មានតម្លៃត្រូវបានការពារ និងមិនអនុញ្ញាតឱ្យកែប្រែឡើយ។"
                  : "Protected Khmer heritage voice models remain safeguarded under strict platform rules."}
              </p>
            </div>
          </div>
          <div className={styles.infoCard}>
            <Mic2 className="h-5 w-5 text-[#ff2bd6] shrink-0 mt-0.5" />
            <div>
              <h3 className={styles.infoTitle}>{isKm ? "ការផ្ទៀងផ្ទាត់ការយល់ព្រម" : "Verified Voice Consent"}</h3>
              <p className={styles.infoDesc}>
                {isKm
                  ? "ការបម្លែងសំឡេងត្រូវការការអនុញ្ញាត និងការត្រួតពិនិត្យឯកសារត្រឹមត្រូវ។"
                  : "Voice conversion workflows require model authorization and owner consent."}
              </p>
            </div>
          </div>
          <div className={styles.infoCard}>
            <Users className="h-5 w-5 text-[#b026ff] shrink-0 mt-0.5" />
            <div>
              <h3 className={styles.infoTitle}>{isKm ? "ការអនុម័តគណនីអ្នកបង្កើត" : "Reviewed Creator Access"}</h3>
              <p className={styles.infoDesc}>
                {isKm
                  ? "គណនីថ្មីត្រូវបានត្រួតពិនិត្យដោយ Admin មុនពេលដំណើរការការងារ AI។"
                  : "New creator registrations undergo admin review before protected Studio GPU access."}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
