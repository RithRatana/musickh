"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const { locale, setLocale } = useI18n();
  const isKm = locale === "km";

  const [step, setStep] = useState<"request" | "confirm">("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [tokenFromLink, setTokenFromLink] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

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
          ? "ប្រសិនបើអ៊ីមែលនេះមានគណនី សូមពិនិត្យ Inbox របស់អ្នក ដើម្បីទទួលតំណកំណត់ពាក្យសម្ងាត់ឡើងវិញ។"
          : "If an account exists for this email, check your inbox for a password reset link.",
        "info",
      );
    } catch (err: any) {
      pushToast(err.message || (isKm ? "សំណើបរាជ័យ" : "Request failed"), "error");
    } finally {
      setLoading(false);
    }
  };

  const confirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, new_password: newPassword }),
      });
      pushToast(isKm ? "បានប្តូរពាក្យសម្ងាត់ដោយជោគជ័យ" : "Password updated. Please sign in.", "success");
      router.push("/login");
    } catch (err: any) {
      pushToast(err.message || (isKm ? "ការកំណត់ឡើងវិញបរាជ័យ" : "Reset failed"), "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh sm:h-dvh sm:overflow-hidden flex items-center justify-center bg-[#FAFAFA] text-[#171717] px-4 py-3 relative">
      <div className="cascade-children relative w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-7 shadow-sm">
        <button
          type="button"
          onClick={() => setLocale(isKm ? "en" : "km")}
          className="absolute top-4 right-4 inline-flex h-8 min-w-[44px] items-center justify-center rounded-lg border border-[#E5E7EB] px-2 text-xs font-semibold text-[#171717] hover:bg-[#F5F5F5] transition"
          aria-label={isKm ? "Switch to English (EN)" : "ប្ដូរទៅភាសាខ្មែរ (KH)"}
        >
          {isKm ? "KH" : "EN"}
        </button>

        <div className="flex flex-col items-center text-center mb-6">
          <Link href="/" className="mb-3">
            <img src="/logo.png" alt="MusicKH AI" width={240} height={120} className="h-12 w-auto object-contain mx-auto" />
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-[#171717]">
            {isKm ? "កំណត់ពាក្យសម្ងាត់ឡើងវិញ" : "Reset Password"}
          </h1>
          <p className="text-xs text-[#737373] mt-1">
            {step === "request"
              ? isKm ? "បញ្ចូលអ៊ីមែលគណនីរបស់អ្នក ដើម្បីទទួលតំណកំណត់ពាក្យសម្ងាត់ឡើងវិញ" : "Enter your email to receive a secure reset link"
              : isKm ? (tokenFromLink ? "បញ្ចូលពាក្យសម្ងាត់ថ្មីរបស់អ្នក" : "បញ្ចូលកូដ និងពាក្យសម្ងាត់ថ្មីរបស់អ្នក") : (tokenFromLink ? "Enter your new password" : "Enter your reset token and new password")}
          </p>
        </div>

        {step === "request" ? (
          <form onSubmit={requestReset} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#737373] mb-1">
                {isKm ? "អ៊ីមែល" : "Email"}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#171717] outline-none focus:border-[#B026FF] transition"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-lg bg-[#B026FF] text-white font-semibold text-sm hover:bg-[#D1127B] disabled:opacity-50 transition"
            >
              {loading
                ? isKm ? "កំពុងផ្ញើ..." : "Sending..."
                : isKm ? "ផ្ញើតំណកំណត់ឡើងវិញ" : "Send Reset Link"}
            </button>
          </form>
        ) : (
          <form onSubmit={confirmReset} className="space-y-3">
            {!tokenFromLink && (
              <div>
                <label className="block text-xs font-medium text-[#737373] mb-1">
                  {isKm ? "កូដកំណត់ឡើងវិញ" : "Reset Token"}
                </label>
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={isKm ? "បញ្ចូលកូដ" : "Reset token"}
                  className="w-full h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#171717] outline-none focus:border-[#B026FF] transition"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[#737373] mb-1">
                {isKm ? "ពាក្យសម្ងាត់ថ្មី" : "New Password"}
              </label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 rounded-lg border border-[#E5E7EB] bg-white pl-3 pr-9 text-sm text-[#171717] outline-none focus:border-[#B026FF] transition"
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
              className="w-full h-10 rounded-lg bg-[#B026FF] text-white font-semibold text-sm hover:bg-[#D1127B] disabled:opacity-50 transition"
            >
              {loading
                ? isKm ? "កំពុងរក្សាទុក..." : "Updating..."
                : isKm ? "បញ្ជាក់ការផ្លាស់ប្តូរ" : "Confirm Reset"}
            </button>
          </form>
        )}

        <p className="mt-5 pt-4 border-t border-[#E5E7EB] text-center text-xs text-[#737373]">
          <Link href="/login" className="text-[#B026FF] font-semibold hover:underline">
            {isKm ? "← ត្រឡប់ទៅចូលគណនី" : "← Back to Sign In"}
          </Link>
        </p>
      </div>
    </div>
  );
}
