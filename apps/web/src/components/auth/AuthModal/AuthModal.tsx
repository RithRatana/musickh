"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Lock, Mail, Sparkles, User, X } from "lucide-react";
import { apiFetch, setAccessToken, setCsrfToken } from "@/lib/api";
import { getAppDestination, resolveSafeStudioCallback } from "@/lib/site-url";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons/SocialAuthButtons";
import { authStyles, localizeAuthHref } from "@/components/auth/AuthShell/AuthShell";
import modalStyles from "./AuthModal.module.css";

export type AuthModalMode = "login" | "register" | null;

interface AuthModalProps {
  mode: AuthModalMode;
  onClose: () => void;
  onSwitchMode: (mode: "login" | "register") => void;
}

export function AuthModal({ mode, onClose, onSwitchMode }: AuthModalProps) {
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

  useEffect(() => {
    setErrorMessage("");
    setShowPass(false);
    setShowConfirm(false);
  }, [mode]);

  useEffect(() => {
    if (!mode) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.removeEventListener("keydown", handleKey);
    };
  }, [mode, onClose]);

  if (!mode) return null;

  const isLogin = mode === "login";

  const handleLogin = async (e: React.FormEvent) => {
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
      onClose();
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

  const handleRegister = async (e: React.FormEvent) => {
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
      onClose();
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
    <div
      className={`modal-backdrop ${modalStyles.backdrop}`}
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          isLogin
            ? isKm ? "ចូលប្រើស្ទូឌីយោ" : "Sign In to Studio"
            : isKm ? "បង្កើតគណនីស្ទូឌីយោ" : "Create Your Studio Account"
        }
        className={`modal-panel studio-scroll ${modalStyles.dialog}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className={modalStyles.closeBtn}
          aria-label={isKm ? "បិទ" : "Close"}
        >
          <X className="h-4 w-4" />
        </button>

        <div className={authStyles.header}>
          <div className={authStyles.logoLink}>
            <img
              src="/logo-brand.png"
              alt="MusicKH AI"
              width={212}
              height={132}
              className={authStyles.logoImg}
            />
          </div>
          <h2 className={authStyles.title}>
            {isLogin
              ? isKm ? "ចូលប្រើស្ទូឌីយោ" : "Sign In to Studio"
              : isKm ? "បង្កើតគណនីស្ទូឌីយោ" : "Create Your Studio Account"}
          </h2>
          <p className={authStyles.subtitle}>
            {isLogin
              ? isKm
                ? "បង្កើតតន្ត្រី AI និងក្លូនសំឡេងច្រៀងកម្រិតស្ទូឌីយោ"
                : "Create AI music and clone vocals at studio quality"
              : isKm
                ? "ចាប់ផ្ដើមផលិតតន្ត្រី និងក្លូនសំឡេងដោយ AI ថ្ងៃនេះ"
                : "Start composing AI music and cloning vocals today"}
          </p>
          {!isLogin && (
            <div className={authStyles.badge}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isKm ? "ទទួលបាន ១០០ ក្រេឌីតឥតគិតថ្លៃ" : "Includes 100 free studio credits"}</span>
            </div>
          )}
        </div>

        {errorMessage && (
          <div role="alert" className={authStyles.errorAlert}>
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {isLogin ? (
          <>
            <form onSubmit={handleLogin} className={authStyles.form}>
              <div className={authStyles.field}>
                <label htmlFor="modal-login-email" className={authStyles.label}>
                  {isKm ? "អ៊ីមែល" : "Email"}
                </label>
                <div className={authStyles.inputWrap}>
                  <Mail className={authStyles.inputIcon} aria-hidden="true" />
                  <input
                    id="modal-login-email"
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
                <label htmlFor="modal-login-password" className={authStyles.label}>
                  {isKm ? "ពាក្យសម្ងាត់" : "Password"}
                </label>
                <div className={authStyles.inputWrap}>
                  <Lock className={authStyles.inputIcon} aria-hidden="true" />
                  <input
                    id="modal-login-password"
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

            <div className={authStyles.footer}>
              <Link
                href={localizeAuthHref("/forgot-password", isKm)}
                onClick={onClose}
                className={authStyles.mutedLink}
              >
                {isKm ? "ភ្លេចពាក្យសម្ងាត់?" : "Forgot password?"}
              </Link>
              <button
                type="button"
                onClick={() => onSwitchMode("register")}
                className={`${modalStyles.switchBtn} ${authStyles.accentLink}`}
              >
                {isKm ? "បង្កើតគណនីថ្មី" : "Create Account"}
              </button>
            </div>
          </>
        ) : (
          <>
            <form onSubmit={handleRegister} className={authStyles.form}>
              <div className={authStyles.field}>
                <label htmlFor="modal-register-name" className={authStyles.label}>
                  {isKm ? "ឈ្មោះពេញ" : "Full Name"}
                </label>
                <div className={authStyles.inputWrap}>
                  <User className={authStyles.inputIcon} aria-hidden="true" />
                  <input
                    id="modal-register-name"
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
                <label htmlFor="modal-register-email" className={authStyles.label}>
                  {isKm ? "អ៊ីមែល" : "Email"}
                </label>
                <div className={authStyles.inputWrap}>
                  <Mail className={authStyles.inputIcon} aria-hidden="true" />
                  <input
                    id="modal-register-email"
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
                  <label htmlFor="modal-register-password" className={authStyles.label}>
                    {isKm ? "ពាក្យសម្ងាត់" : "Password"}
                  </label>
                  <div className={authStyles.inputWrap}>
                    <Lock className={authStyles.inputIcon} aria-hidden="true" />
                    <input
                      id="modal-register-password"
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
                  <label htmlFor="modal-register-confirm" className={authStyles.label}>
                    {isKm ? "បញ្ជាក់ពាក្យសម្ងាត់" : "Confirm Password"}
                  </label>
                  <div className={authStyles.inputWrap}>
                    <Lock className={authStyles.inputIcon} aria-hidden="true" />
                    <input
                      id="modal-register-confirm"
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

            <div className={`${authStyles.footer} ${authStyles.footerCenter}`}>
              <span>
                {isKm ? "មានគណនីរួចហើយ?" : "Already have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => onSwitchMode("login")}
                  className={`${modalStyles.switchBtn} ${authStyles.accentLink}`}
                >
                  {isKm ? "ចូលគណនី" : "Sign In"}
                </button>
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
