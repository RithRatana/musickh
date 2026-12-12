"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { apiFetch, setAccessToken, setCsrfToken } from "@/lib/api";
import { getAppDestination, resolveSafeStudioCallback } from "@/lib/site-url";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons";

export default function LoginPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const { locale, setLocale } = useI18n();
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
    <div className="min-h-dvh sm:h-dvh sm:overflow-hidden flex items-center justify-center bg-[#FAFAFA] text-[#171717] px-4 py-3 relative">
      <div className="cascade-children relative w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-5 sm:px-6 sm:py-5 shadow-sm">
        <button
          type="button"
          onClick={() => setLocale(isKm ? "en" : "km")}
          title={isKm ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
          className="absolute top-3.5 right-3.5 inline-flex h-8 w-10 items-center justify-center rounded-lg border border-[#E5E7EB] hover:bg-[#F5F5F5] transition"
          aria-label={isKm ? "Switch to English" : "ប្ដូរទៅភាសាខ្មែរ"}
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
              <path d="M0 0L24 16M24 0L0 16" stroke="#FF2BD6" strokeWidth="1.6" />
              <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="5" />
              <path d="M12 0V16M0 8H24" stroke="#FF2BD6" strokeWidth="3" />
            </svg>
          )}
        </button>

        <div className="flex flex-col items-center text-center mb-3">
          <Link href="/" className="mb-1.5">
            <img src="/logo.png" alt="MusicKH AI" width={240} height={120} className="h-10 w-auto object-contain mx-auto" />
          </Link>

          <h1 className="text-lg font-bold tracking-tight text-[#171717]">
            {isKm ? "ចូលប្រើស្ទូឌីយោ" : "Sign In to Studio"}
          </h1>
          <p className="text-[11px] text-[#737373] mt-0.5">
            {isKm ? "បង្កើតតន្ត្រី AI និងក្លូនសំឡេងច្រៀងកម្រិតស្ទូឌីយោ" : "Create AI music and clone vocals at studio quality"}
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-2.5 rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/10 px-3 py-2 text-xs text-[#9D174D]"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-2">
          <div>
            <label className="block text-[11px] font-medium text-[#737373] mb-0.5">
              {isKm ? "អ៊ីមែល" : "Email"}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#171717] outline-none focus:border-[#B026FF] transition"
              placeholder="user@musickh.com"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#737373] mb-0.5">
              {isKm ? "ពាក្យសម្ងាត់" : "Password"}
            </label>
            <div className="relative">
              <input
                type={showPass ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white pl-3 pr-9 text-sm text-[#171717] outline-none focus:border-[#B026FF] transition"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#171717]"
                aria-label="Toggle password"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-9.5 mt-1 rounded-lg btn-primary font-semibold text-sm disabled:opacity-50"
          >
            {loading
              ? isKm ? "កំពុងចូល..." : "Signing in..."
              : isKm ? "ចូលគណនី" : "Sign In"}
          </button>
        </form>

        <div className="mt-2.5 space-y-2">
          <SocialAuthButtons mode="login" isKm={isKm} />
        </div>

        <div className="mt-3 pt-2.5 border-t border-[#E5E7EB] flex items-center justify-between text-xs text-[#737373]">
          <Link href="/forgot-password" className="hover:text-[#171717] transition">
            {isKm ? "ភ្លេចពាក្យសម្ងាត់?" : "Forgot password?"}
          </Link>
          <Link href="/register" className="text-[#B026FF] font-semibold hover:underline">
            {isKm ? "បង្កើតគណនីថ្មី" : "Create Account"}
          </Link>
        </div>
      </div>
    </div>
  );
}
