"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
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
    <div className={`${styles.page} selection:bg-[#27272A] selection:text-[#EDEDED]`}>
      <div aria-hidden="true" className={styles.ambientGlow} />

      {/* Centered Vercel Auth Card */}
      <main className={styles.centerMain}>
        <div className={styles.card}>
          <button
            type="button"
            onClick={() => setLocale(isKm ? "en" : "km")}
            className={`${styles.langBtn} active:!transform-none`}
            aria-label={isKm ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
            title={isKm ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
          >
            {isKm ? (
              <svg className="h-3.5 w-5 rounded-[2px] shrink-0" viewBox="0 0 24 16" aria-hidden="true">
                <rect width="24" height="16" fill="#032EA1" />
                <rect y="4" width="24" height="8" fill="#E00025" />
                <path
                  fill="#FFFFFF"
                  d="M7.6 10.8H16.4V10.0H15.6V9.1H14.5V7.4L13.9 6.3L13.3 7.4V8.8H12.8V6.5L12 5.1L11.2 6.5V8.8H10.7V7.4L10.1 6.3L9.5 7.4V9.1H8.4V10.0H7.6Z"
                />
              </svg>
            ) : (
              <svg className="h-3.5 w-5 rounded-[2px] shrink-0" viewBox="0 0 24 16" aria-hidden="true">
                <rect width="24" height="16" fill="#012169" />
                <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
                <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
                <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="5" />
                <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
              </svg>
            )}
          </button>

          <div className="mb-7 text-center">
            <div className="flex flex-col items-center gap-2.5 mb-4">
              <img
                src="/logo-brand.png"
                alt="MusicKH AI"
                className="h-11 w-auto object-contain select-none"
              />
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-400/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-sky-200">
                <ShieldCheck className="h-3 w-3 text-sky-400" />
                <span>Admin Console</span>
              </span>
            </div>
            <h1 className="text-[1.35rem] font-semibold tracking-tight text-[#FAFAFA]">
              {t("adminLogin.signInHeading")}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8E8E98]">
              {t("adminLogin.subtitle")}
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-5 text-rose-300 flex items-center gap-2"
            >
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* VIEW 1: Primary Admin Credentials */}
          {view === "login" && (
            <form key="login" onSubmit={submitAdminLogin} className="space-y-4">
              <div>
                <label htmlFor="admin-email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  {t("adminLogin.emailLabel")}
                </label>
                <input
                  id="admin-email"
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
                  <label htmlFor="admin-password" className="text-xs font-medium text-[var(--text-secondary)]">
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
                    id="admin-password"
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
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#EDEDED] transition cursor-pointer"
                    aria-label={t("common.togglePassword")}
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label htmlFor="admin-remember" className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer pt-0.5">
                <input
                  id="admin-remember"
                  type="checkbox"
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-sky-500"
                />
                <span>{t("adminLogin.rememberSession")}</span>
              </label>

              <button type="submit" disabled={loading} className={`${styles.primaryBtn} mt-1`}>
                <Lock className="h-4 w-4" />
                <span>{loading ? t("adminLogin.signingIn") : t("adminLogin.signInBtn")}</span>
              </button>
            </form>
          )}

          {/* VIEW 2: TOTP MFA / Recovery Code Challenge */}
          {view === "mfa" && (
            <form key="mfa" onSubmit={submitAdminLogin} className="space-y-4">
              <div className="rounded-lg border border-[#27272A] bg-[#000000] p-3.5 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#EDEDED]">
                  <KeyRound className="h-4 w-4 text-[#A1A1AA]" />
                  <span>{t("adminLogin.mfaTitle")}</span>
                </div>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">{t("adminLogin.mfaDesc")}</p>
              </div>

              {!useRecoveryCode ? (
                <div>
                  <label className="block text-xs font-medium text-[#D4D4D8] mb-1.5">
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
                  <label className="block text-xs font-medium text-[#D4D4D8] mb-1.5">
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
                  className="text-[#A1A1AA] hover:text-[#EDEDED] inline-flex items-center gap-1 cursor-pointer transition"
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
                <h2 className="text-sm font-semibold text-[#EDEDED]">{t("adminLogin.mfaEnrollTitle")}</h2>
                <p className="text-xs leading-relaxed text-[#A1A1AA]">{t("adminLogin.mfaEnrollDesc")}</p>
                {mfaEnrollmentUri && (
                  <a className="inline-block text-xs text-[#EDEDED] underline" href={mfaEnrollmentUri}>
                    {t("adminLogin.mfaEnrollOpenUri")}
                  </a>
                )}
                <code className="block break-all rounded-lg border border-[#27272A] bg-[#000000] p-3 font-mono text-sm text-[#EDEDED]">
                  {mfaEnrollmentSecret}
                </code>
                <p className="text-xs text-[#A1A1AA]">{t("adminLogin.mfaEnrollPrivateNote")}</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#D4D4D8] mb-1.5" htmlFor="initial-mfa-code">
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
                <h2 className="text-sm font-semibold text-[#EDEDED]">{t("adminLogin.recoveryCodesTitle")}</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                  {t("adminLogin.recoveryCodesDesc")}
                </p>
              </div>
              <ul className="grid grid-cols-2 gap-2 rounded-lg border border-[#27272A] bg-[#000000] p-3 font-mono text-sm text-[#EDEDED]">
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
                <h2 className="text-sm font-semibold text-[#EDEDED]">{t("adminLogin.recoveryTitle")}</h2>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">{t("adminLogin.recoveryDesc")}</p>
              </div>

              {recoverySentMsg && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300 flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
                  <span>{recoverySentMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#D4D4D8] mb-1.5">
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
                className="w-full text-center text-xs text-[#A1A1AA] hover:text-[#EDEDED] inline-flex items-center justify-center gap-1 pt-1 cursor-pointer transition"
              >
                <ArrowLeft className="h-3 w-3" /> {t("adminLogin.backToLogin")}
              </button>
            </form>
          )}
        </div>

        {/* Minimal Security Strip */}
        <div className={styles.securityStrip}>
          <span>{t("adminLogin.noticeEnv")}</span>
          <span>·</span>
          <span>{t("adminLogin.noticeSession")}</span>
          <span>·</span>
          <span>{t("adminLogin.noticeMonitor")}</span>
        </div>
      </main>
    </div>
  );
}
