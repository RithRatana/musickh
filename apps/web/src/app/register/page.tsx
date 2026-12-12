"use client";

import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, setAccessToken, setCsrfToken } from "@/lib/api";
import { getAppDestination, resolveSafeStudioCallback } from "@/lib/site-url";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons";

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
              className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#171717] outline-none focus:border-[#B026FF] transition"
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
              className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#171717] outline-none focus:border-[#B026FF] transition"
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
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white pl-3 pr-9 text-sm text-[#171717] outline-none focus:border-[#B026FF] transition"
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
          <SocialAuthButtons mode="register" isKm={isKm} />
        </div>

        <p className="mt-3 pt-2.5 border-t border-[#E5E7EB] text-center text-xs text-[#737373]">
          {isKm ? "មានគណនីរួចហើយ?" : "Already have an account?"}{" "}
          <Link href="/login" className="text-[#B026FF] font-semibold hover:underline">
            {isKm ? "ចូលគណនី" : "Sign In"}
          </Link>
        </p>
      </div>
    </div>
  );
}
