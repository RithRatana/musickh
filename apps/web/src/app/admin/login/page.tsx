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

export default function AdminLoginPage() {
  const { pushToast } = useToast();
  const { locale, setLocale, t } = useI18n();
  const isKm = locale === "km";

  const [view, setView] = useState<"login" | "mfa" | "recovery">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberSession, setRememberSession] = useState(false);
  const [showPass, setShowPass] = useState(false);

  // MFA challenge state (only activated when backend returns mfa_required: true)
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [totpCode, setTotpCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");

  // Admin recovery request state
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
        mfa_required?: boolean;
        csrf_token?: string;
        admin?: { email: string; rbac_role: string };
      }>("/admin/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          remember_session: rememberSession,
          totp_code: view === "mfa" && !useRecoveryCode ? totpCode : undefined,
          recovery_code: view === "mfa" && useRecoveryCode ? recoveryCode : undefined,
        }),
      });

      if (res.mfa_required) {
        setView("mfa");
        setLoading(false);
        return;
      }

      if (res.csrf_token) setCsrfToken(res.csrf_token);
      pushToast(t("adminLogin.successToast"), "success");
      window.location.replace("/admin");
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
    <div className="h-dvh min-h-0 bg-[#050506] text-zinc-100 flex flex-col items-center justify-center px-4 py-4 sm:px-6 sm:py-6 relative overflow-hidden selection:bg-[#EC168C]/25">
      {/* Quiet control-room background: atmospheric, but deliberately low contrast. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(236,22,140,0.16),transparent_42%),radial-gradient(circle_at_100%_100%,rgba(0,184,204,0.08),transparent_38%),linear-gradient(rgba(255,255,255,0.018)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.018)_1px,transparent_1px)] bg-[size:auto,auto,64px_64px,64px_64px]"
      />
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-1/4 h-72 w-72 rounded-full bg-[#EC168C]/8 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 bottom-1/4 h-80 w-80 rounded-full bg-[#00B8CC]/6 blur-3xl" />

      <div className="admin-login-cascade relative z-10 flex max-h-full w-full max-w-[520px] flex-col justify-center gap-3 sm:gap-4">
        <div className="admin-login-card rounded-xl border border-white/[0.09] bg-[#0B0B0E]/95 backdrop-blur-xl p-6 shadow-[0_18px_55px_rgba(0,0,0,0.42)] sm:p-8">
          {/* Top Bar: Security Status + Language Switcher */}
          <div className="flex items-center justify-between gap-3 mb-6 sm:mb-7">
            <span
              className={`inline-flex items-center gap-2 rounded-lg border border-emerald-400/25 bg-emerald-400/[0.08] px-3 py-1.5 font-sans text-emerald-300 ${
                isKm
                  ? "text-xs font-medium tracking-normal leading-none"
                  : "text-[10px] font-bold uppercase tracking-[0.12em]"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]" />
              <span>{t("adminLogin.badge")}</span>
            </span>
            <button
              type="button"
              onClick={() => setLocale(isKm ? "en" : "km")}
              className="inline-flex h-9 w-11 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.035] transition-colors duration-150 hover:border-white/[0.2] hover:bg-white/[0.07]"
              aria-label={isKm ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
              title={isKm ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
            >
              {isKm ? (
                <svg className="h-4 w-6 rounded-[2px] shrink-0" viewBox="0 0 24 16" aria-hidden="true">
                  <rect width="24" height="16" fill="#032EA1" />
                  <rect y="4" width="24" height="8" fill="#E00025" />
                  <path
                    fill="#FFFFFF"
                    d="M7.6 10.8H16.4V10.0H15.6V9.1H14.5V7.4L13.9 6.3L13.3 7.4V8.8H12.8V6.5L12 5.1L11.2 6.5V8.8H10.7V7.4L10.1 6.3L9.5 7.4V9.1H8.4V10.0H7.6Z"
                  />
                </svg>
              ) : (
                <svg className="h-4 w-6 rounded-[2px] shrink-0" viewBox="0 0 24 16" aria-hidden="true">
                  <rect width="24" height="16" fill="#012169" />
                  <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
                  <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
                  <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="5" />
                  <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
                </svg>
              )}
            </button>
          </div>

          {/* Enterprise Brand Header */}
          <div className="mb-6 sm:mb-7 space-y-1.5">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-xl border border-[#EC168C]/35 bg-[#EC168C]/[0.08] flex items-center justify-center text-[#ff2ca0] shrink-0">
                <ShieldCheck className="h-6 w-6" strokeWidth={1.8} />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.24em] text-zinc-500">
                  {t("adminLogin.brand")}
                </div>
                <h1 className="mt-1 text-xl font-bold tracking-[-0.025em] text-white sm:text-2xl">
                  {t("adminLogin.portal")}
                </h1>
              </div>
            </div>
            <p className="max-w-[34rem] text-xs leading-6 text-zinc-400 sm:text-sm">{t("adminLogin.subtitle")}</p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-300 flex items-start gap-2"
            >
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* VIEW 1: Primary Admin Credentials */}
          {view === "login" && (
            <form key="login" onSubmit={submitAdminLogin} className="admin-login-form space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  {t("adminLogin.emailLabel")}
                </label>
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("adminLogin.emailPlaceholder")}
                  className="w-full h-11 rounded-lg border border-white/[0.11] bg-black/35 px-4 text-sm text-white placeholder:text-zinc-600 outline-none transition-colors duration-150 focus:border-[#EC168C]/70 focus:bg-white/[0.025] focus:ring-2 focus:ring-[#EC168C]/10"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-zinc-300">
                    {t("adminLogin.passwordLabel")}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setRecoveryEmail(email);
                      setView("recovery");
                    }}
                    className="text-xs font-medium text-zinc-400 hover:text-[#ff43aa] transition"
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
                    className="w-full h-11 rounded-lg border border-white/[0.11] bg-black/35 pl-4 pr-11 text-sm text-white placeholder:text-zinc-600 outline-none transition-colors duration-150 focus:border-[#EC168C]/70 focus:bg-white/[0.025] focus:ring-2 focus:ring-[#EC168C]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 transition hover:text-zinc-200"
                    aria-label={t("common.togglePassword")}
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-zinc-400 cursor-pointer pt-0.5">
                <input
                  type="checkbox"
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#EC168C]"
                />
                <span>{t("adminLogin.rememberSession")}</span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 mt-2 rounded-lg bg-[#ec168c] text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 transition-colors duration-150 hover:bg-[#e41485] hover:shadow-[0_4px_12px_rgba(236,22,140,0.18)]"
              >
                <Lock className="h-4 w-4" />
                <span>{loading ? t("adminLogin.signingIn") : t("adminLogin.signInBtn")}</span>
              </button>
            </form>
          )}

          {/* VIEW 2: Real TOTP MFA / Recovery Code Challenge */}
          {view === "mfa" && (
            <form key="mfa" onSubmit={submitAdminLogin} className="admin-login-form space-y-4">
              <div className="rounded-xl border border-[#1E1E24] bg-[#050506] p-3.5 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <KeyRound className="h-4 w-4 text-[#00B8CC]" />
                  <span>{t("adminLogin.mfaTitle")}</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  {t("adminLogin.mfaDesc")}
                </p>
              </div>

              {!useRecoveryCode ? (
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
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
                    className="w-full h-11 rounded-lg border border-[#26262E] bg-[#050506] px-3.5 text-center font-mono text-lg tracking-[0.35em] text-white outline-none focus:border-[#00B8CC]"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    {t("adminLogin.mfaRecoveryLabel")}
                  </label>
                  <input
                    type="text"
                    required
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    placeholder="XXXX-XXXX"
                    className="w-full h-10 rounded-lg border border-[#26262E] bg-[#050506] px-3.5 font-mono text-sm uppercase text-white outline-none focus:border-[#00B8CC]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 rounded-lg bg-[#EC168C] hover:bg-[#D90B78] text-white font-semibold text-sm disabled:opacity-50 transition"
              >
                {loading ? t("adminLogin.signingIn") : t("adminLogin.mfaVerifyBtn")}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => setUseRecoveryCode((v) => !v)}
                  className="text-[#00B8CC] hover:underline"
                >
                  {useRecoveryCode ? t("adminLogin.mfaTotpToggle") : t("adminLogin.mfaRecoveryToggle")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setView("login");
                    setErrorMsg(null);
                  }}
                  className="text-zinc-400 hover:text-white inline-flex items-center gap-1"
                >
                  <ArrowLeft className="h-3 w-3" /> {t("adminLogin.backToLogin")}
                </button>
              </div>
            </form>
          )}

          {/* VIEW 3: Separate Admin Account Recovery */}
          {view === "recovery" && (
            <form key="recovery" onSubmit={submitRecoveryRequest} className="admin-login-form space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-white">{t("adminLogin.recoveryTitle")}</h2>
                <p className="text-xs text-zinc-400 leading-relaxed">{t("adminLogin.recoveryDesc")}</p>
              </div>

              {recoverySentMsg && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300 flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{recoverySentMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  {t("adminLogin.emailLabel")}
                </label>
                <input
                  type="email"
                  required
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder={t("adminLogin.emailPlaceholder")}
                  className="w-full h-10 rounded-lg border border-[#26262E] bg-[#050506] px-3.5 text-sm text-white outline-none focus:border-[#EC168C]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 rounded-lg bg-[#EC168C] hover:bg-[#D90B78] text-white font-semibold text-sm disabled:opacity-50 transition"
              >
                {loading ? t("adminLogin.recoverySubmitting") : t("adminLogin.recoverySubmit")}
              </button>

              <button
                type="button"
                onClick={() => {
                  setView("login");
                  setErrorMsg(null);
                  setRecoverySentMsg(null);
                }}
                className="w-full text-center text-xs text-zinc-400 hover:text-white inline-flex items-center justify-center gap-1 pt-1"
              >
                <ArrowLeft className="h-3 w-3" /> {t("adminLogin.backToLogin")}
              </button>
            </form>
          )}
        </div>

        {/* Security Notices Footer */}
        <div className="rounded-xl border border-white/[0.07] bg-[#0A0A0C]/80 px-4 py-3 text-[11px] leading-5 text-zinc-500 grid sm:grid-cols-2 gap-x-6 gap-y-0.5">
          <div>• {t("adminLogin.noticeEnv")}</div>
          <div>• {t("adminLogin.noticeAuth")}</div>
          <div>• {t("adminLogin.noticeSession")}</div>
          <div>• {t("adminLogin.noticeMonitor")}</div>
        </div>
      </div>
    </div>
  );
}
