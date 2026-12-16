"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { AuthShell, authStyles, localizeAuthHref } from "@/components/auth/AuthShell/AuthShell";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [step, setStep] = useState<"request" | "confirm">("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [tokenFromLink, setTokenFromLink] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const resetToken = params.get("token");
    if (resetToken) {
      setToken(resetToken);
      setTokenFromLink(true);
      setStep("confirm");
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage("");
    try {
      const res = await apiFetch<{ message: string; dev_reset_token?: string }>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (res.dev_reset_token) {
        setToken(res.dev_reset_token);
        setStep("confirm");
      }
      pushToast(
        isKm
          ? "ប្រសិនបើអ៊ីមែលនេះមានគណនី សូមពិនិត្យប្រអប់សារអ៊ីមែលរបស់អ្នក ដើម្បីទទួលតំណកំណត់ពាក្យសម្ងាត់ឡើងវិញ។"
          : "If an account exists for this email, check your inbox for a password reset link.",
        "info",
      );
    } catch (err: any) {
      const msg = err.message || (isKm ? "សំណើបរាជ័យ" : "Request failed");
      setErrorMessage(msg);
      pushToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const confirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage("");
    try {
      await apiFetch("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, new_password: newPassword }),
      });
      pushToast(isKm ? "បានប្តូរពាក្យសម្ងាត់ដោយជោគជ័យ" : "Password updated. Please sign in.", "success");
      router.push(localizeAuthHref("/login", isKm));
    } catch (err: any) {
      const msg = err.message || (isKm ? "ការកំណត់ឡើងវិញបរាជ័យ" : "Reset failed");
      setErrorMessage(msg);
      pushToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={isKm ? "កំណត់ពាក្យសម្ងាត់ឡើងវិញ" : "Reset Password"}
      subtitle={
        step === "request"
          ? isKm
            ? "បញ្ចូលអ៊ីមែលគណនីរបស់អ្នក ដើម្បីទទួលតំណកំណត់ពាក្យសម្ងាត់ឡើងវិញ"
            : "Enter your email to receive a secure reset link"
          : isKm
            ? tokenFromLink
              ? "បញ្ចូលពាក្យសម្ងាត់ថ្មីរបស់អ្នក"
              : "បញ្ចូលកូដ និងពាក្យសម្ងាត់ថ្មីរបស់អ្នក"
            : tokenFromLink
              ? "Enter your new password"
              : "Enter your reset token and new password"
      }
      errorMessage={errorMessage}
      footerCentered
      footer={
        <Link href={localizeAuthHref("/login", isKm)} className={authStyles.accentLink}>
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isKm ? "ត្រឡប់ទៅចូលគណនី" : "Back to Sign In"}</span>
        </Link>
      }
    >
      {step === "request" ? (
        <form onSubmit={requestReset} className={authStyles.form}>
          <div className={authStyles.field}>
            <label htmlFor="forgot-email" className={authStyles.label}>
              {isKm ? "អ៊ីមែល" : "Email"}
            </label>
            <div className={authStyles.inputWrap}>
              <Mail className={authStyles.inputIcon} aria-hidden="true" />
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isKm ? "បញ្ចូលអ៊ីមែលរបស់អ្នក" : "you@example.com"}
                className={authStyles.input}
              />
            </div>
          </div>

          <button type="submit" disabled={loading} className={authStyles.submitBtn}>
            {loading
              ? isKm ? "កំពុងផ្ញើ..." : "Sending..."
              : isKm ? "ផ្ញើតំណកំណត់ឡើងវិញ" : "Send Reset Link"}
          </button>
        </form>
      ) : (
        <form onSubmit={confirmReset} className={authStyles.form}>
          {!tokenFromLink && (
            <div className={authStyles.field}>
              <label htmlFor="reset-token" className={authStyles.label}>
                {isKm ? "កូដកំណត់ឡើងវិញ" : "Reset Token"}
              </label>
              <div className={authStyles.inputWrap}>
                <KeyRound className={authStyles.inputIcon} aria-hidden="true" />
                <input
                  id="reset-token"
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={isKm ? "បញ្ចូលកូដ" : "Reset token"}
                  className={authStyles.input}
                />
              </div>
            </div>
          )}

          <div className={authStyles.field}>
            <label htmlFor="reset-password" className={authStyles.label}>
              {isKm ? "ពាក្យសម្ងាត់ថ្មី" : "New Password"}
            </label>
            <div className={authStyles.inputWrap}>
              <Lock className={authStyles.inputIcon} aria-hidden="true" />
              <input
                id="reset-password"
                type={showPass ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className={`${authStyles.input} ${authStyles.inputWithToggle}`}
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className={authStyles.toggleBtn}
                aria-label={
                  showPass
                    ? isKm ? "លាក់ពាក្យសម្ងាត់" : "Hide password"
                    : isKm ? "បង្ហាញពាក្យសម្ងាត់" : "Show password"
                }
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className={authStyles.submitBtn}>
            {loading
              ? isKm ? "កំពុងរក្សាទុក..." : "Updating..."
              : isKm ? "បញ្ជាក់ការផ្លាស់ប្តូរ" : "Confirm Reset"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
