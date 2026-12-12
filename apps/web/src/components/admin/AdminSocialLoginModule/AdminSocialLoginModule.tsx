"use client";

import React, { useCallback, useEffect, useState } from "react";
import { KeyRound, Save, ShieldCheck } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminModal } from "@/components/admin/ui/AdminModal/AdminModal";
import { AdminPageHeader } from "@/components/admin/ui/AdminPageHeader/AdminPageHeader";
import { AdminStatusBadge } from "@/components/admin/ui/AdminStatusBadge/AdminStatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { adminApiFetch, apiFetch } from "@/lib/api";
import styles from "./AdminSocialLoginModule.module.css";

interface ProviderSetting {
  enabled: boolean;
  showButton: boolean;
  allowLogin: boolean;
  allowSignUp: boolean;
}

interface SocialLoginAdminConfig {
  google: ProviderSetting;
  apple: ProviderSetting;
  version: number;
  updatedBy: string;
  updatedAt: string;
}

interface ProviderRuntimeStatus {
  google?: { configured?: boolean };
  apple?: { configured?: boolean };
}

const DEFAULT_SETTING: ProviderSetting = {
  enabled: true,
  showButton: true,
  allowLogin: true,
  allowSignUp: true,
};

export function AdminSocialLoginModule() {
  const { locale } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [google, setGoogle] = useState<ProviderSetting>({ ...DEFAULT_SETTING });
  const [apple, setApple] = useState<ProviderSetting>({ ...DEFAULT_SETTING });
  const [version, setVersion] = useState<number>(1);
  const [updatedBy, setUpdatedBy] = useState<string>("");
  const [updatedAt, setUpdatedAt] = useState<string>("");
  const [googleConfigured, setGoogleConfigured] = useState<boolean | null>(null);
  const [appleConfigured, setAppleConfigured] = useState<boolean | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [reason, setReason] = useState("");

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const cfg = await adminApiFetch<SocialLoginAdminConfig>("/admin/auth-settings/social-login");
      setGoogle(cfg.google || { ...DEFAULT_SETTING });
      setApple(cfg.apple || { ...DEFAULT_SETTING });
      setVersion(cfg.version ?? 1);
      setUpdatedBy(cfg.updatedBy || "");
      setUpdatedAt(cfg.updatedAt || "");

      const [runtimeRes] = await Promise.allSettled([
        apiFetch<ProviderRuntimeStatus>("/auth/oauth/providers"),
      ]);
      if (runtimeRes.status === "fulfilled") {
        setGoogleConfigured(Boolean(runtimeRes.value?.google?.configured));
        setAppleConfigured(Boolean(runtimeRes.value?.apple?.configured));
      } else {
        setGoogleConfigured(null);
        setAppleConfigured(null);
      }
    } catch (err: any) {
      setError(
        err?.message ||
          (isKm ? "មិនអាចផ្ទុកការកំណត់ Social Login បានទេ" : "Failed to load social login settings.")
      );
    } finally {
      setLoading(false);
    }
  }, [isKm]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const handleConfirmSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaCode.trim()) {
      pushToast(isKm ? "សូមបញ្ចូលកូដ MFA TOTP ថ្មី" : "Fresh MFA TOTP code is required.", "error");
      return;
    }
    setSaving(true);
    try {
      const updated = await adminApiFetch<SocialLoginAdminConfig>("/admin/auth-settings/social-login", {
        method: "PUT",
        headers: {
          "X-Admin-MFA-Code": mfaCode.trim(),
        },
        body: JSON.stringify({
          google,
          apple,
          reason: reason.trim() || "Updated Social Login Providers from Admin Console",
        }),
      });
      setGoogle(updated.google);
      setApple(updated.apple);
      setVersion(updated.version);
      setUpdatedBy(updated.updatedBy);
      setUpdatedAt(updated.updatedAt);
      setConfirmOpen(false);
      setMfaCode("");
      setReason("");
      pushToast(
        isKm ? "បានរក្សាទុកការកំណត់ Social Login ដោយជោគជ័យ" : "Social login provider settings saved.",
        "success"
      );
    } catch (err: any) {
      pushToast(err?.message || "Failed to save social login settings.", "error");
    } finally {
      setSaving(false);
    }
  };

  const renderProviderCard = (
    title: string,
    subtitle: string,
    setting: ProviderSetting,
    setSetting: React.Dispatch<React.SetStateAction<ProviderSetting>>,
    configured: boolean | null
  ) => (
    <section className={styles.providerCard}>
      <div className={styles.cardHeader}>
        <div className={styles.providerIdentity}>
          <span className={styles.providerIcon}>
            <KeyRound size={18} />
          </span>
          <div>
            <h2 className={styles.cardTitle}>{title}</h2>
            <p className={styles.cardSubtitle}>{subtitle}</p>
          </div>
        </div>
        <AdminStatusBadge
          tone={configured === true ? "success" : configured === false ? "warn" : "neutral"}
          label={
            configured === true
              ? isKm ? "OAuth បានភ្ជាប់" : "OAuth Connected"
              : configured === false
                ? isKm ? "មិនទាន់កំណត់ OAuth" : "OAuth Not Configured"
                : isKm ? "ស្ថានភាពមិនទាន់ដឹង" : "Status Unavailable"
          }
        />
      </div>

      <div className={styles.toggleList}>
        <label className={styles.toggleRow}>
          <span className={styles.toggleLabel}>
            {isKm ? "បើក / បិទការចូលប្រើ" : "Enable Provider"}
          </span>
          <input
            type="checkbox"
            checked={setting.enabled}
            onChange={(e) =>
              setSetting((prev) => ({
                ...prev,
                enabled: e.target.checked,
              }))
            }
          />
        </label>

        <label className={styles.toggleRow}>
          <span className={styles.toggleLabel}>
            {isKm ? "បង្ហាញ / លាក់ប៊ូតុង" : "Show Button on Login & Sign Up"}
          </span>
          <input
            type="checkbox"
            checked={setting.showButton}
            disabled={!setting.enabled}
            onChange={(e) => setSetting((prev) => ({ ...prev, showButton: e.target.checked }))}
          />
        </label>

        <label className={styles.toggleRow}>
          <span className={styles.toggleLabel}>
            {isKm ? "អនុញ្ញាតឱ្យចូលប្រើ (Login)" : "Allow Login"}
          </span>
          <input
            type="checkbox"
            checked={setting.allowLogin}
            disabled={!setting.enabled}
            onChange={(e) => setSetting((prev) => ({ ...prev, allowLogin: e.target.checked }))}
          />
        </label>

        <label className={styles.toggleRow}>
          <span className={styles.toggleLabel}>
            {isKm ? "អនុញ្ញាតឱ្យចុះឈ្មោះ (Sign Up)" : "Allow Sign Up"}
          </span>
          <input
            type="checkbox"
            checked={setting.allowSignUp}
            disabled={!setting.enabled}
            onChange={(e) => setSetting((prev) => ({ ...prev, allowSignUp: e.target.checked }))}
          />
        </label>
      </div>
    </section>
  );

  return (
    <AdminShell>
      <div className={styles.container}>
        <AdminPageHeader
          eyebrow={isKm ? "ការកំណត់ការផ្ទៀងផ្ទាត់ និងការចូលប្រើ" : "Authentication & Login Settings"}
          title={isKm ? "ការចូលប្រើតាមបណ្ដាញសង្គម (Social Login)" : "Social Login Providers"}
          subtitle={
            isKm
              ? "គ្រប់គ្រងប៊ូតុង Google OAuth និង Apple Sign-In សម្រាប់ទំព័រចូលប្រើ និងចុះឈ្មោះរបស់អតិថិជន។"
              : "Centrally enable, disable, and control Google OAuth and Apple Sign-In for Customer Login and Sign Up."
          }
          isKm={isKm}
          loading={loading}
          onRefresh={() => void loadConfig()}
        />

        {error && <div className={styles.noticeBanner}>{error}</div>}

        <div className={styles.providerGrid}>
          {renderProviderCard(
            "Google Login",
            isKm ? "Google OAuth 2.0 + PKCE" : "Google OAuth 2.0 + PKCE",
            google,
            setGoogle,
            googleConfigured
          )}
          {renderProviderCard(
            "Apple Login",
            isKm ? "Sign in with Apple" : "Sign in with Apple",
            apple,
            setApple,
            appleConfigured
          )}
        </div>

        <div className={styles.footerBar}>
          <div className={styles.metaText}>
            <ShieldCheck size={14} style={{ display: "inline", marginRight: 6 }} />
            {isKm
              ? `កំណែ v${version} · កែប្រែចុងក្រោយដោយ ${updatedBy || "—"}`
              : `Version v${version} · Last updated by ${updatedBy || "—"}${updatedAt ? ` (${new Date(updatedAt).toLocaleString()})` : ""}`}
          </div>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => setConfirmOpen(true)}
            disabled={loading || saving}
          >
            <Save size={15} />
            {isKm ? "រក្សាទុកការផ្លាស់ប្តូរ" : "Save Changes"}
          </button>
        </div>

        <AdminModal
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          title={isKm ? "បញ្ជាក់ការផ្លាស់ប្តូរជាមួយ MFA" : "Confirm Social Login Changes (Fresh MFA)"}
        >
          <form onSubmit={handleConfirmSave} className={styles.container}>
            <p className={styles.cardSubtitle}>
              {isKm
                ? "ការផ្លាស់ប្តូរការចូលប្រើអតិថិជនតម្រូវឱ្យមានការផ្ទៀងផ្ទាត់ MFA (TOTP) ថ្មី និងកត់ត្រាទុកក្នុង Audit Log។"
                : "Modifying customer authentication providers requires fresh MFA TOTP verification and is recorded in the immutable audit log."}
            </p>
            <div>
              <label className={styles.fieldLabel}>
                {isKm ? "កូដ MFA TOTP (6 ខ្ទង់)" : "Fresh MFA TOTP Code (6 digits)"}
              </label>
              <input
                className={styles.fieldInput}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="123456"
                required
              />
            </div>
            <div>
              <label className={styles.fieldLabel}>
                {isKm ? "មូលហេតុនៃការផ្លាស់ប្តូរ" : "Change Reason"}
              </label>
              <input
                className={styles.fieldInput}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={isKm ? "បើក ឬបិទ Google / Apple Login" : "Enable or disable Google / Apple login"}
              />
            </div>
            <div className={styles.actionRow}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setConfirmOpen(false)}>
                {isKm ? "បោះបង់" : "Cancel"}
              </button>
              <button type="submit" className={styles.primaryBtn} disabled={saving}>
                {saving ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "បញ្ជាក់ និងរក្សាទុក" : "Confirm & Save"}
              </button>
            </div>
          </form>
        </AdminModal>
      </div>
    </AdminShell>
  );
}
