"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { apiFetch, setAccessToken, setCsrfToken } from "@/lib/api";
import { getAppDestination, resolveSafeStudioCallback } from "@/lib/site-url";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons/SocialAuthButtons";
import { AuthShell, authStyles, localizeAuthHref } from "@/components/auth/AuthShell/AuthShell";

export default function LoginPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const { locale } = useI18n();
  const isKm = locale === "km";

  const isDev = process.env.NODE_ENV === "development";
  const [email, setEmail] = useState(isDev ? (process.env.NEXT_PUBLIC_DEV_LOGIN_EMAIL ?? "") : "");
  const [password, setPassword] = useState(isDev ? (process.env.NEXT_PUBLIC_DEV_LOGIN_PASSWORD ?? "") : "");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage("");
    try {
      const res = await apiFetch<any>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      setAccessToken("");
      if (res.csrf_token) setCsrfToken(res.csrf_token);
      pushToast(isKm ? "ចូលគណនីបានជោគជ័យ" : "Signed in successfully", "success");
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
      const msg = err.message || (isKm ? "ការចូលគណនីបរាជ័យ" : "Sign in failed");
      setErrorMessage(msg);
      pushToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={isKm ? "ចូលប្រើស្ទូឌីយោ" : "Sign In to Studio"}
      subtitle={
        isKm
          ? "បង្កើតតន្ត្រី AI និងក្លូនសំឡេងច្រៀងកម្រិតស្ទូឌីយោ"
          : "Create AI music and clone vocals at studio quality"
      }
      errorMessage={errorMessage}
      footer={
        <>
          <Link href={localizeAuthHref("/forgot-password", isKm)} className={authStyles.mutedLink}>
            {isKm ? "ភ្លេចពាក្យសម្ងាត់?" : "Forgot password?"}
          </Link>
          <Link href={localizeAuthHref("/register", isKm)} className={authStyles.accentLink}>
            {isKm ? "បង្កើតគណនីថ្មី" : "Create Account"}
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className={authStyles.form}>
        <div className={authStyles.field}>
          <label htmlFor="login-email" className={authStyles.label}>
            {isKm ? "អ៊ីមែល" : "Email"}
          </label>
          <div className={authStyles.inputWrap}>
            <Mail className={authStyles.inputIcon} aria-hidden="true" />
            <input
              id="login-email"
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

        <div className={authStyles.field}>
          <label htmlFor="login-password" className={authStyles.label}>
            {isKm ? "ពាក្យសម្ងាត់" : "Password"}
          </label>
          <div className={authStyles.inputWrap}>
            <Lock className={authStyles.inputIcon} aria-hidden="true" />
            <input
              id="login-password"
              type={showPass ? "text" : "password"}
              autoComplete="current-password"
              required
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

        <button type="submit" disabled={loading} className={authStyles.submitBtn}>
          {loading
            ? isKm ? "កំពុងចូល..." : "Signing in..."
            : isKm ? "ចូលគណនី" : "Sign In"}
        </button>
      </form>

      <SocialAuthButtons mode="login" isKm={isKm} />
    </AuthShell>
  );
}
