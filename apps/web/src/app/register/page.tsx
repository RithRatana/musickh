"use client";

import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, setAccessToken, setCsrfToken } from "@/lib/api";
import { getAppDestination, resolveSafeStudioCallback } from "@/lib/site-url";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const { locale, setLocale } = useI18n();
  const isKm = locale === "km";

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      pushToast(isKm ? "ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ" : "Passwords do not match", "error");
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
      pushToast(err.message || (isKm ? "ការចុះឈ្មោះបរាជ័យ" : "Registration failed"), "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh sm:h-dvh sm:overflow-hidden flex items-center justify-center bg-[#FAFAFA] text-[#171717] px-4 py-3 relative">
      <div className="relative w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-5 sm:px-6 sm:py-5 shadow-sm">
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
              <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
              <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="5" />
              <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
            </svg>
          )}
        </button>

        <div className="flex flex-col items-center text-center mb-3">
          <Link href="/" className="mb-1.5">
            <img src="/logo.png" alt="MusicKH AI" width={240} height={120} className="h-10 w-auto object-contain mx-auto" />
          </Link>
          <h1 className="text-lg font-bold tracking-tight text-[#171717]">
            {isKm ? "បង្កើតគណនី MusicKH AI" : "Create Account MusicKH AI"}
          </h1>
          <p className="text-[11px] text-[#737373] mt-0.5">
            {isKm ? "ទទួលបាន 100 ក្រេឌីតភ្លាមៗសម្រាប់បង្កើតតន្ត្រី" : "Start composing with 100 studio credits"}
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-2">
          <div>
            <label className="block text-[11px] font-medium text-[#737373] mb-0.5">
              {isKm ? "ឈ្មោះ" : "Name"}
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#171717] outline-none focus:border-[#EC168C] transition"
              placeholder={isKm ? "ឈ្មោះរបស់អ្នក" : "Your name"}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#737373] mb-0.5">
              {isKm ? "អ៊ីមែល" : "Email"}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#171717] outline-none focus:border-[#EC168C] transition"
              placeholder="you@example.com"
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
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white pl-3 pr-9 text-sm text-[#171717] outline-none focus:border-[#EC168C] transition"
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
          <div>
            <label className="block text-[11px] font-medium text-[#737373] mb-0.5">
              {isKm ? "បញ្ជាក់ពាក្យសម្ងាត់ម្ដងទៀត" : "Confirm Password"}
            </label>
            <div className="relative">
              <input
                type={showConfirm ? "text" : "password"}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white pl-3 pr-9 text-sm text-[#171717] outline-none focus:border-[#EC168C] transition"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#171717]"
                aria-label="Toggle confirm password"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-9.5 mt-1 rounded-lg btn-primary font-semibold text-sm disabled:opacity-50"
          >
            {loading
              ? isKm ? "កំពុងបង្កើត..." : "Creating account..."
              : isKm ? "បង្កើតគណនី" : "Create Account"}
          </button>
        </form>

        <div className="mt-2.5 space-y-2">
          <div className="relative flex py-0.5 items-center">
            <div className="flex-grow border-t border-[#E5E7EB]" />
            <span className="shrink mx-3 text-[11px] text-[#737373]">{isKm ? "ឬ" : "or"}</span>
            <div className="flex-grow border-t border-[#E5E7EB]" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  const st = await apiFetch<{ configured: boolean }>("/auth/oauth/google/status");
                  if (!st.configured) {
                    pushToast(isKm ? "សូមដាក់ GOOGLE_CLIENT_ID ក្នុង .env ជាមុនសិន" : "Set GOOGLE_CLIENT_ID in .env to enable Google Sign-In", "info");
                    return;
                  }
                  const isLocalHost =
                    typeof window !== "undefined" &&
                    (window.location.hostname === "localhost" || window.location.hostname.endsWith(".localhost"));
                  const configuredApi = process.env.NEXT_PUBLIC_API_URL || "";
                  const oauthStartBase = isLocalHost
                    ? "/api/v1"
                    : configuredApi.startsWith("http")
                      ? configuredApi.replace(/\/$/, "")
                      : "https://api.musickh.com/api/v1";
                  window.location.href = `${oauthStartBase}/auth/oauth/google/start?callbackUrl=%2F`;
                } catch (e: any) { pushToast(e.message, "error"); }
              }}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-semibold text-[#171717] hover:bg-[#F5F5F5] transition"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/><path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/></svg>
              <span>Google</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  const st = await apiFetch<{ configured: boolean }>("/auth/oauth/facebook/status");
                  if (!st.configured) {
                    pushToast(isKm ? "សូមដាក់ FACEBOOK_APP_ID ក្នុង .env ជាមុនសិន" : "Set FACEBOOK_APP_ID in .env to enable Facebook Sign-In", "info");
                    return;
                  }
                  window.location.href = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"}/auth/oauth/facebook/start`;
                } catch (e: any) { pushToast(e.message, "error"); }
              }}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-semibold text-[#171717] hover:bg-[#F5F5F5] transition"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="#1877F2"><path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.413c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/></svg>
              <span>Facebook</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  const st = await apiFetch<{ configured: boolean }>("/auth/oauth/discord/status");
                  if (!st.configured) {
                    pushToast(isKm ? "សូមដាក់ DISCORD_CLIENT_ID ក្នុង .env ជាមុនសិន" : "Set DISCORD_CLIENT_ID in .env to enable Discord Sign-In", "info");
                    return;
                  }
                  window.location.href = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"}/auth/oauth/discord/start`;
                } catch (e: any) { pushToast(e.message, "error"); }
              }}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-semibold text-[#171717] hover:bg-[#F5F5F5] transition"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="#5865F2"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>
              <span>Discord</span>
            </button>
          </div>
        </div>

        <p className="mt-3 pt-2.5 border-t border-[#E5E7EB] text-center text-xs text-[#737373]">
          {isKm ? "មានគណនីរួចហើយ?" : "Already have an account?"}{" "}
          <Link href="/login" className="text-[#EC168C] font-semibold hover:underline">
            {isKm ? "ចូលគណនី" : "Sign In"}
          </Link>
        </p>
      </div>
    </div>
  );
}
