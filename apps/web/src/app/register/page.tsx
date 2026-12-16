"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Mail, Sparkles, User } from "lucide-react";
import { apiFetch, setAccessToken, setCsrfToken } from "@/lib/api";
import { getAppDestination, resolveSafeStudioCallback } from "@/lib/site-url";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons/SocialAuthButtons";
import { AuthShell, authStyles, localizeAuthHref } from "@/components/auth/AuthShell/AuthShell";

export default function RegisterPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    if (password !== confirmPassword) {
      const mismatchMsg = isKm ? "ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ" : "Passwords do not match";
      setErrorMessage(mismatchMsg);
      pushToast(mismatchMsg, "error");
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<any>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          display_name: displayName,
          email,
          password,
          preferred_language: locale,
        }),
      });
      setAccessToken("");
      if (res.csrf_token) setCsrfToken(res.csrf_token);
      pushToast(isKm ? "បង្កើតគណនីបានជោគជ័យ" : "Account created successfully", "success");
      const isPending = res.user?.approval_status && res.user.approval_status !== "APPROVED";
      const rawCallback = isPending
        ? "/pending-approval"
        : typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("callbackUrl")
          : null;
      const target = isPending
        ? getAppDestination("/pending-approval")
        : resolveSafeStudioCallback(rawCallback);
      if (target.startsWith("http")) {
        window.location.replace(target);
      } else {
        router.replace(target);
      }
    } catch (err: any) {
      const msg = err.message || (isKm ? "ការចុះឈ្មោះបរាជ័យ" : "Registration failed");
      setErrorMessage(msg);
      pushToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={isKm ? "បង្កើតគណនីស្ទូឌីយោ" : "Create Your Studio Account"}
      subtitle={
        isKm
          ? "ចាប់ផ្ដើមផលិតតន្ត្រី និងក្លូនសំឡេងដោយ AI ថ្ងៃនេះ"
          : "Start composing AI music and cloning vocals today"
      }
      badge={
        <>
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isKm ? "ទទួលបាន ១០០ ក្រេឌីតឥតគិតថ្លៃ" : "Includes 100 free studio credits"}</span>
        </>
      }
      errorMessage={errorMessage}
      footerCentered
      footer={
        <span>
          {isKm ? "មានគណនីរួចហើយ?" : "Already have an account?"}{" "}
          <Link href={localizeAuthHref("/login", isKm)} className={authStyles.accentLink}>
            {isKm ? "ចូលគណនី" : "Sign In"}
          </Link>
        </span>
      }
    >
      <form onSubmit={onSubmit} className={authStyles.form}>
        <div className={authStyles.field}>
          <label htmlFor="register-name" className={authStyles.label}>
            {isKm ? "ឈ្មោះពេញ" : "Full Name"}
          </label>
          <div className={authStyles.inputWrap}>
            <User className={authStyles.inputIcon} aria-hidden="true" />
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={authStyles.input}
              placeholder={isKm ? "បញ្ចូលឈ្មោះរបស់អ្នក" : "Your name"}
            />
          </div>
        </div>

        <div className={authStyles.field}>
          <label htmlFor="register-email" className={authStyles.label}>
            {isKm ? "អ៊ីមែល" : "Email"}
          </label>
          <div className={authStyles.inputWrap}>
            <Mail className={authStyles.inputIcon} aria-hidden="true" />
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={authStyles.input}
              placeholder={isKm ? "បញ្ចូលអ៊ីមែលរបស់អ្នក" : "you@example.com"}
            />
          </div>
        </div>

        <div className={authStyles.fieldRow}>
          <div className={authStyles.field}>
            <label htmlFor="register-password" className={authStyles.label}>
              {isKm ? "ពាក្យសម្ងាត់" : "Password"}
            </label>
            <div className={authStyles.inputWrap}>
              <Lock className={authStyles.inputIcon} aria-hidden="true" />
              <input
                id="register-password"
                type={showPass ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${authStyles.input} ${authStyles.inputWithToggle}`}
                placeholder="••••••••"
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

          <div className={authStyles.field}>
            <label htmlFor="register-confirm" className={authStyles.label}>
              {isKm ? "បញ្ជាក់ពាក្យសម្ងាត់" : "Confirm Password"}
            </label>
            <div className={authStyles.inputWrap}>
              <Lock className={authStyles.inputIcon} aria-hidden="true" />
              <input
                id="register-confirm"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={`${authStyles.input} ${authStyles.inputWithToggle}`}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className={authStyles.toggleBtn}
                aria-label={
                  showConfirm
                    ? isKm ? "លាក់ការបញ្ជាក់ពាក្យសម្ងាត់" : "Hide confirm password"
                    : isKm ? "បង្ហាញការបញ្ជាក់ពាក្យសម្ងាត់" : "Show confirm password"
                }
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        <button type="submit" disabled={loading} className={authStyles.submitBtn}>
          {loading
            ? isKm ? "កំពុងបង្កើត..." : "Creating account..."
            : isKm ? "បង្កើតគណនី" : "Create Account"}
        </button>
      </form>

      <SocialAuthButtons mode="register" isKm={isKm} />
    </AuthShell>
  );
}
