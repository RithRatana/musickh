"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { adminApiFetch } from "@/lib/api";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const resetToken = searchParams.get("token") || "";
    setToken(resetToken);
    if (resetToken) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [searchParams]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!token) {
      setError("This reset link is invalid or has expired. Request a new one.");
      return;
    }
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await adminApiFetch("/admin/auth/recovery/reset", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      setPassword("");
      setConfirmation("");
      setToken("");
      setComplete(true);
    } catch {
      setError("This reset link is invalid or has expired. Request a new one.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--vc-canvas)] px-4 text-zinc-100">
      <section className="w-full max-w-md rounded-xl border border-white/10 bg-[#0D1126] p-6 shadow-xl sm:p-8">
        <h1 className="text-xl font-bold text-white">Reset Admin password</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          Choose a new password. Mandatory MFA remains enabled for your next sign-in.
        </p>
        {complete ? (
          <div className="mt-6 space-y-4">
            <p role="status" className="text-sm text-[var(--vc-muted)]">
              Your password was reset. Sign in with your new password and complete MFA.
            </p>
            <button
              type="button"
              onClick={() => router.replace("/admin/login")}
              className="h-10 w-full rounded-lg bg-[var(--vc-text)] text-sm font-semibold text-white hover:bg-[#8A12D6]"
            >
              Return to Admin login
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm text-zinc-300">
              New password
              <input
                type="password"
                required
                minLength={12}
                maxLength={200}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#192044] bg-[var(--vc-canvas)] px-3 text-white outline-none focus:border-[var(--vc-border-hover)]"
              />
            </label>
            <label className="block text-sm text-zinc-300">
              Confirm new password
              <input
                type="password"
                required
                minLength={12}
                maxLength={200}
                autoComplete="new-password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#192044] bg-[var(--vc-canvas)] px-3 text-white outline-none focus:border-[var(--vc-border-hover)]"
              />
            </label>
            {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
            <button
              type="submit"
              disabled={loading || !token}
              className="h-10 w-full rounded-lg bg-[var(--vc-text)] text-sm font-semibold text-white transition hover:bg-[#8A12D6] disabled:opacity-50"
            >
              {loading ? "Resetting password…" : "Reset password"}
            </button>
            <button
              type="button"
              onClick={() => router.replace("/admin/login")}
              className="w-full text-center text-sm text-zinc-400 hover:text-white"
            >
              Back to login
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

export default function AdminResetPasswordPage() {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-[var(--vc-canvas)]" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
