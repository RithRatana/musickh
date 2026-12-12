"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  Lock,
  ServerCog,
  ShieldCheck,
} from "lucide-react";
import { adminApiFetch, setCsrfToken } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import styles from "./AdminLogin.module.css";

export default function AdminLoginPage() {
  const { pushToast } = useToast();
  const { locale, setLocale, t } = useI18n();
  const isKm = locale === "km";

  const [view, setView] = useState<"login" | "mfa" | "mfa-enrollment" | "recovery" | "recovery-codes">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberSession, setRememberSession] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [totpCode, setTotpCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [mfaEnrollmentSecret, setMfaEnrollmentSecret] = useState("");
  const [mfaEnrollmentUri, setMfaEnrollmentUri] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoverySentMsg, setRecoverySentMsg] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const submitAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await adminApiFetch<{
        authenticated?: boolean;
        mfa_required?: boolean;
        mfaRequired?: boolean;
        mfa_enrollment_required?: boolean;
        mfaEnrollmentRequired?: boolean;
        csrf_token?: string;
        csrfToken?: string;
        admin?: { email: string; rbac_role: string };
      }>("/admin/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          rememberSession,
          remember_session: rememberSession,
          totpCode: view === "mfa" && !useRecoveryCode ? totpCode : undefined,
          totp_code: view === "mfa" && !useRecoveryCode ? totpCode : undefined,
          recoveryCode: view === "mfa" && useRecoveryCode ? recoveryCode : undefined,
          recovery_code: view === "mfa" && useRecoveryCode ? recoveryCode : undefined,
        }),
      });

      const nextCsrf = res.csrf_token || res.csrfToken;
      if (nextCsrf) {
        setCsrfToken(nextCsrf);
      }

      if (res.mfaEnrollmentRequired || res.mfa_enrollment_required) {
        const enrollment = await adminApiFetch<{ secret: string; otpauthUri: string }>("/admin/auth/mfa/enroll", {
          method: "POST",
        });
        setMfaEnrollmentSecret(enrollment.secret);
        setMfaEnrollmentUri(enrollment.otpauthUri);
        setView("mfa-enrollment");
        setLoading(false);
        return;
      }

      if (res.mfaRequired || res.mfa_required) {
        setView("mfa");
        setLoading(false);
        return;
      }

      if (res.authenticated === false) {
        throw new Error(t("adminLogin.errorGeneric"));
      }
      pushToast(t("adminLogin.successToast"), "success");
      window.location.replace("/dashboard");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("adminLogin.errorGeneric");
      setErrorMsg(msg);
      pushToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const submitMfaEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await adminApiFetch<{ recovery_codes: string[] }>("/admin/auth/mfa/verify", {
        method: "POST",
        body: JSON.stringify({ code: totpCode }),
      });
      setRecoveryCodes(result.recovery_codes);
      setView("recovery-codes");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("adminLogin.errorGeneric");
      setErrorMsg(msg);
      pushToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const submitRecoveryRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setRecoverySentMsg(null);
    try {
      const res = await adminApiFetch<{ message: string }>("/admin/auth/recovery/request", {
        method: "POST",
        body: JSON.stringify({ email: recoveryEmail }),
      });
      setRecoverySentMsg(res.message);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : t("adminLogin.errorGeneric"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`${styles.page} selection:bg-[#B026FF]/25`}>
      <div aria-hidden="true" className={styles.ambientGrid} />

      <div className={styles.shellGrid}>
        {/* Left Pane (Desktop Full-Screen Control-Plane Showcase) */}
        <aside className={styles.brandPane}>
          <div className={styles.brandInner}>
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-lg border border-[#B026FF]/40 bg-[#B026FF]/12 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#D896FF]">
                <span className="h-2 w-2 rounded-full bg-[#FF2BD6]" />
                <span>{t("adminLogin.controlPlaneEyebrow")}</span>
              </div>

              <div className="flex items-center gap-3.5 pt-1">
                <div className="h-11 w-11 rounded-xl border border-[#B026FF]/45 bg-[#B026FF]/15 flex items-center justify-center text-[#FF2BD6] shrink-0">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-[0.22em] text-[#B8B3D1]">
                    {t("adminLogin.brand")}
                  </div>
                  <div className="text-base font-extrabold text-[#F5F3FF]">
                    {t("adminLogin.portal")}
                  </div>
                </div>
              </div>

              <h2 className="min-h-[4.5rem] text-2xl xl:text-3xl font-extrabold tracking-tight text-[#F5F3FF] leading-snug">
                {t("adminLogin.controlPlaneHeadline")}
              </h2>
              <p className="min-h-[4.25rem] text-sm leading-relaxed text-[#B8B3D1]">
                {t("adminLogin.controlPlaneDesc")}
              </p>
            </div>

            <div className="space-y-2.5">
              <div className={styles.featureCard}>
                <span className={styles.featureIcon}>
                  <ServerCog className="h-4 w-4" />
                </span>
                <span className="text-xs xl:text-sm font-semibold text-[#F5F3FF]">
                  {t("adminLogin.featureIsolation")}
                </span>
              </div>
              <div className={styles.featureCard}>
                <span className={styles.featureIcon}>
                  <KeyRound className="h-4 w-4" />
                </span>
                <span className="text-xs xl:text-sm font-semibold text-[#F5F3FF]">
                  {t("adminLogin.featureMfa")}
                </span>
              </div>
              <div className={styles.featureCard}>
                <span className={styles.featureIcon}>
                  <FileCheck2 className="h-4 w-4" />
                </span>
                <span className="text-xs xl:text-sm font-semibold text-[#F5F3FF]">
                  {t("adminLogin.featureAudit")}
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* Right Pane (Full-Screen Centered Authentication Card) */}
        <main className={styles.formPane}>
          <div className={styles.card}>
            {/* Top Bar: Security Status + Language Switcher (EN / KH) */}
            <div className="flex items-center justify-between gap-3 mb-4">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border border-[#B026FF]/40 bg-[#B026FF]/12 px-2.5 py-1 font-sans text-[11px] font-semibold text-[#D896FF] ${
                  isKm
                    ? "tracking-normal leading-none"
                    : "uppercase tracking-[0.1em]"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#FF2BD6]" />
                <span>{t("adminLogin.badge")}</span>
              </span>

              <button
                type="button"
                onClick={() => setLocale(isKm ? "en" : "km")}
                className={styles.langBtn}
                aria-label={isKm ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
                title={isKm ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
              >
                {isKm ? (
                  <>
                    <svg className="h-3.5 w-5 rounded-[2px] shrink-0" viewBox="0 0 24 16" aria-hidden="true">
                      <rect width="24" height="16" fill="#032EA1" />
                      <rect y="4" width="24" height="8" fill="#E00025" />
                      <path
                        fill="#FFFFFF"
                        d="M7.6 10.8H16.4V10.0H15.6V9.1H14.5V7.4L13.9 6.3L13.3 7.4V8.8H12.8V6.5L12 5.1L11.2 6.5V8.8H10.7V7.4L10.1 6.3L9.5 7.4V9.1H8.4V10.0H7.6Z"
                      />
                    </svg>
                    <span>KH</span>
                  </>
                ) : (
                  <>
                    <svg className="h-3.5 w-5 rounded-[2px] shrink-0" viewBox="0 0 24 16" aria-hidden="true">
                      <rect width="24" height="16" fill="#012169" />
                      <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
                      <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
                      <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="5" />
                      <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
                    </svg>
                    <span>EN</span>
                  </>
                )}
              </button>
            </div>

            <div className={styles.cardBody}>
              {/* Card Header (compact on desktop since left pane shows full brand; full on mobile) */}
              <div className="mb-4 space-y-1">
                <div className="flex items-center gap-3 lg:hidden mb-2">
                  <div className="h-9 w-9 rounded-xl border border-[#B026FF]/40 bg-[#B026FF]/15 flex items-center justify-center text-[#FF2BD6] shrink-0">
                    <ShieldCheck className="h-5 w-5" strokeWidth={1.8} />
                  </div>
                  <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#B8B3D1]">
                    {t("adminLogin.brand")} · {t("adminLogin.portal")}
                  </div>
                </div>
                <h1 className="text-xl font-bold tracking-tight text-[#F5F3FF] sm:text-2xl leading-8">
                  {t("adminLogin.signInHeading")}
                </h1>
                <p className="text-xs leading-5 text-[#B8B3D1] min-h-[1.25rem]">{t("adminLogin.subtitle")}</p>
              </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-3 rounded-lg border border-[#FF2BD6]/45 bg-[#FF2BD6]/12 px-3 py-2 text-xs leading-5 text-[#FF8CE8] flex items-center gap-2 shrink-0"
              >
                <AlertCircle className="h-3.5 w-3.5 text-[#FF8CE8] shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* VIEW 1: Primary Admin Credentials */}
            {view === "login" && (
              <form key="login" onSubmit={submitAdminLogin} className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-[#F5F3FF] mb-1.5">
                    {t("adminLogin.emailLabel")}
                  </label>
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t("adminLogin.emailPlaceholder")}
                    className={styles.input}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-sm font-medium text-[#F5F3FF]">
                      {t("adminLogin.passwordLabel")}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setRecoveryEmail(email);
                        setView("recovery");
                      }}
                      className={styles.textBtn}
                    >
                      {t("adminLogin.forgotPassword")}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPass ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("adminLogin.passwordPlaceholder")}
                      className={`${styles.input} pr-11`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#B8B3D1] cursor-pointer"
                      aria-label={t("common.togglePassword")}
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[#B8B3D1] cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={rememberSession}
                    onChange={(e) => setRememberSession(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#B026FF]"
                  />
                  <span>{t("adminLogin.rememberSession")}</span>
                </label>

                <button type="submit" disabled={loading} className={`${styles.primaryBtn} mt-2`}>
                  <Lock className="h-4 w-4" />
                  <span>{loading ? t("adminLogin.signingIn") : t("adminLogin.signInBtn")}</span>
                </button>
              </form>
            )}

            {/* VIEW 2: Real TOTP MFA / Recovery Code Challenge */}
            {view === "mfa" && (
              <form key="mfa" onSubmit={submitAdminLogin} className="space-y-4">
                <div className="rounded-xl border border-[#252D5C] bg-[#080B1A] p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#F5F3FF]">
                    <KeyRound className="h-4 w-4 text-[#B026FF]" />
                    <span>{t("adminLogin.mfaTitle")}</span>
                  </div>
                  <p className="text-xs text-[#B8B3D1] leading-relaxed">{t("adminLogin.mfaDesc")}</p>
                </div>

                {!useRecoveryCode ? (
                  <div>
                    <label className="block text-xs font-medium text-[#F5F3FF] mb-1.5">
                      {t("adminLogin.mfaCodeLabel")}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                      placeholder="000000"
                      className={`${styles.input} text-center font-mono text-lg tracking-[0.35em]`}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-[#F5F3FF] mb-1.5">
                      {t("adminLogin.mfaRecoveryLabel")}
                    </label>
                    <input
                      type="text"
                      required
                      value={recoveryCode}
                      onChange={(e) => setRecoveryCode(e.target.value)}
                      placeholder="XXXX-XXXX"
                      className={`${styles.input} font-mono uppercase`}
                    />
                  </div>
                )}

                <button type="submit" disabled={loading} className={styles.primaryBtn}>
                  {loading ? t("adminLogin.signingIn") : t("adminLogin.mfaVerifyBtn")}
                </button>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setUseRecoveryCode((v) => !v)}
                    className={styles.textBtn}
                  >
                    {useRecoveryCode ? t("adminLogin.mfaTotpToggle") : t("adminLogin.mfaRecoveryToggle")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setView("login");
                      setErrorMsg(null);
                    }}
                    className="text-[#B8B3D1] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="h-3 w-3" /> {t("adminLogin.backToLogin")}
                  </button>
                </div>
              </form>
            )}

            {/* VIEW 3: Mandatory First-Login MFA Enrollment */}
            {view === "mfa-enrollment" && (
              <form key="mfa-enrollment" onSubmit={submitMfaEnrollment} className="space-y-4">
                <div className="space-y-2">
                  <h2 className="text-sm font-bold text-[#F5F3FF]">{t("adminLogin.mfaEnrollTitle")}</h2>
                  <p className="text-xs leading-relaxed text-[#B8B3D1]">{t("adminLogin.mfaEnrollDesc")}</p>
                  {mfaEnrollmentUri && (
                    <a className="inline-block text-xs text-[#D896FF] underline" href={mfaEnrollmentUri}>
                      {t("adminLogin.mfaEnrollOpenUri")}
                    </a>
                  )}
                  <code className="block break-all rounded-lg border border-[#252D5C] bg-[#080B1A] p-3 font-mono text-sm text-[#F5F3FF]">
                    {mfaEnrollmentSecret}
                  </code>
                  <p className="text-xs text-[#B8B3D1]">{t("adminLogin.mfaEnrollPrivateNote")}</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#F5F3FF] mb-1.5" htmlFor="initial-mfa-code">
                    {t("adminLogin.mfaEnrollCodeLabel")}
                  </label>
                  <input
                    id="initial-mfa-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="000000"
                    className={`${styles.input} text-center font-mono text-lg tracking-[0.35em]`}
                  />
                </div>
                <button type="submit" disabled={loading} className={styles.primaryBtn}>
                  {loading ? t("adminLogin.mfaEnrollVerifying") : t("adminLogin.mfaEnrollVerifyBtn")}
                </button>
              </form>
            )}

            {/* VIEW 4: Recovery Codes */}
            {view === "recovery-codes" && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-[#F5F3FF]">{t("adminLogin.recoveryCodesTitle")}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#B8B3D1]">
                    {t("adminLogin.recoveryCodesDesc")}
                  </p>
                </div>
                <ul className="grid grid-cols-2 gap-2 rounded-lg border border-[#252D5C] bg-[#080B1A] p-3 font-mono text-sm text-[#F5F3FF]">
                  {recoveryCodes.map((code) => (
                    <li key={code}>{code}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    pushToast(t("adminLogin.successToast"), "success");
                    window.location.replace("/dashboard");
                  }}
                  className={styles.primaryBtn}
                >
                  {t("adminLogin.recoveryCodesContinue")}
                </button>
              </div>
            )}

            {/* VIEW 5: Separate Admin Account Recovery */}
            {view === "recovery" && (
              <form key="recovery" onSubmit={submitRecoveryRequest} className="space-y-4">
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-[#F5F3FF]">{t("adminLogin.recoveryTitle")}</h2>
                  <p className="text-xs text-[#B8B3D1] leading-relaxed">{t("adminLogin.recoveryDesc")}</p>
                </div>

                {recoverySentMsg && (
                  <div className="rounded-xl border border-[#B026FF]/40 bg-[#B026FF]/12 px-3.5 py-2.5 text-xs text-[#D896FF] flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{recoverySentMsg}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#F5F3FF] mb-1.5">
                    {t("adminLogin.emailLabel")}
                  </label>
                  <input
                    type="email"
                    required
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    placeholder={t("adminLogin.emailPlaceholder")}
                    className={styles.input}
                  />
                </div>

                <button type="submit" disabled={loading} className={styles.primaryBtn}>
                  {loading ? t("adminLogin.recoverySubmitting") : t("adminLogin.recoverySubmit")}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setView("login");
                    setErrorMsg(null);
                    setRecoverySentMsg(null);
                  }}
                  className="w-full text-center text-xs text-[#B8B3D1] inline-flex items-center justify-center gap-1 pt-1 cursor-pointer"
                >
                  <ArrowLeft className="h-3 w-3" /> {t("adminLogin.backToLogin")}
                </button>
              </form>
            )}
            </div>
            {/* Security Notices Footer integrated cleanly inside card (strict 2 rows) */}
            <div className={styles.noticeFooter}>
              <div className={styles.noticeItem}>• {t("adminLogin.noticeEnv")}</div>
              <div className={styles.noticeItem}>• {t("adminLogin.noticeAuth")}</div>
              <div className={styles.noticeItem}>• {t("adminLogin.noticeSession")}</div>
              <div className={styles.noticeItem}>• {t("adminLogin.noticeMonitor")}</div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
