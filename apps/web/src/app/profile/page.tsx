"use client";

import React, { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Bell, Camera, Coins, Mail, Save, Sparkles, User } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

export default function ProfilePage() {
  const { pushToast } = useToast();
  const { locale, t } = useI18n();
  const isKm = locale === "km";

  const [credits, setCredits] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    try {
      const [p, c, n] = await Promise.all([
        apiFetch<any>("/users/profile"),
        apiFetch<any>("/users/credits"),
        apiFetch<{ items: any[] }>("/users/notifications"),
      ]);
      setCredits(c);
      setNotifications(n.items || []);
      setDisplayName(p.display_name || "");
      setEmail(p.email || "");
      setBio(p.bio || "");
      setAvatarUrl(p.avatar_url || null);
    } catch {
      // handled
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/users/profile", {
        method: "PATCH",
        body: JSON.stringify({ email, display_name: displayName, bio }),
      });
      pushToast(t("profile.updatedToast"), "success");
      loadAll();
    } catch (err: any) {
      pushToast(err.message || t("profile.updateFailedToast"), "error");
    } finally {
      setSaving(false);
    }
  };

  const uploadPhoto = async (file: File) => {
    setUploadingPhoto(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const result = await apiFetch<{ avatar_url: string }>("/users/profile/avatar", {
        method: "POST",
        body,
      });
      setAvatarUrl(result.avatar_url);
      pushToast(t("profile.photoUpdatedToast"), "success");
    } catch (err: any) {
      pushToast(err.message || t("profile.updateFailedToast"), "error");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const initials =
    (displayName || email || "U")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "U";

  const transactions: any[] = credits?.transactions || [];
  const totalEarned =
    credits?.lifetime_earned ??
    transactions.filter((tx) => tx.amount > 0).reduce((sum, tx) => sum + tx.amount, 0);
  const totalSpent =
    credits?.lifetime_spent ??
    transactions.filter((tx) => tx.amount < 0).reduce((sum, tx) => sum + Math.abs(tx.amount), 0);

  return (
    <AppShell>
      <div className="space-y-5 max-w-5xl mx-auto">
        {/* Profile Header Card */}
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative shrink-0">
                <div className="h-16 w-16 overflow-hidden rounded-full bg-gradient-to-br from-[#B026FF] to-[#8A12D6] text-lg font-bold text-white ring-2 ring-[#B026FF]/30 flex items-center justify-center shadow-sm">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={t("profile.photo")} className="h-full w-full object-cover" />
                  ) : (
                    <span>{initials}</span>
                  )}
                </div>
                <label
                  title={t("profile.changePhoto")}
                  className="absolute -bottom-0.5 -right-0.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#171717] shadow-sm hover:border-[#B026FF] hover:text-[#B026FF] transition"
                >
                  <Camera className="h-3 w-3" />
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={uploadingPhoto}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) uploadPhoto(file);
                      event.currentTarget.value = "";
                    }}
                  />
                </label>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B026FF]">
                  {isKm ? "គណនីស្ទូឌីយោ" : "Studio Account"}
                </p>
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#171717] truncate">
                  {displayName || t("profile.title")}
                </h1>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#737373] truncate">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{email || "—"}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 text-xs font-semibold text-[#171717] hover:border-[#B026FF]/40 transition">
                <Camera className="h-3.5 w-3.5 text-[#B026FF]" />
                <span>{uploadingPhoto ? t("profile.uploadingPhoto") : t("profile.changePhoto")}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={uploadingPhoto}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) uploadPhoto(file);
                    event.currentTarget.value = "";
                  }}
                />
              </label>
            </div>
          </div>
        </section>

        {/* Main 2-Column Grid */}
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Left: Personal Info Form */}
          <form
            onSubmit={saveProfile}
            className="lg:col-span-7 rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2.5">
                <span className="h-8 w-8 rounded-lg bg-[#B026FF]/12 border border-[#B026FF]/20 text-[#B026FF] inline-flex items-center justify-center">
                  <User className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-bold text-sm text-[#171717]">{t("profile.userInfo")}</h2>
                  <p className="text-[11px] text-[#737373]">
                    {isKm ? "កែប្រែឈ្មោះ អ៊ីមែល និងព័ត៌មានសង្ខេបរបស់អ្នក" : "Update your display name, email, and bio"}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-[#737373] mb-1.5">
                  {t("profile.displayName")}
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full h-10 rounded-xl studio-input px-3.5 text-sm"
                  placeholder={isKm ? "ឈ្មោះបង្ហាញ" : "Display name"}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#737373] mb-1.5">
                  {t("profile.email")}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 rounded-xl studio-input px-3.5 text-sm"
                  placeholder="user@musickh.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#737373] mb-1.5">
                {t("profile.bio")}
              </label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl studio-input px-3.5 py-2.5 text-sm leading-relaxed resize-none"
                placeholder={isKm ? "សរសេរព័ត៌មានសង្ខេបអំពីអ្នក..." : "Tell us a bit about your music style..."}
              />
            </div>

            <div className="pt-2 flex items-center justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl btn-primary font-semibold px-5 text-xs disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : t("profile.saveBtn")}</span>
              </button>
            </div>
          </form>

          {/* Right: Credits & Notifications */}
          <div className="lg:col-span-5 space-y-5">
            {/* Credit Ledger */}
            <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2">
                  <span className="h-7 w-7 rounded-lg bg-[#B026FF]/12 border border-[#B026FF]/20 text-[#B026FF] inline-flex items-center justify-center">
                    <Coins className="h-3.5 w-3.5" />
                  </span>
                  <span>{t("profile.creditLedger")}</span>
                </h2>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#B026FF]/12 border border-[#B026FF]/20 px-2.5 py-0.5 text-[10px] font-semibold text-[#B026FF]">
                  <Sparkles className="h-3 w-3" />
                  {isKm ? "សកម្ម" : "Active"}
                </span>
              </div>

              <div className="rounded-xl border border-[#B026FF]/25 bg-[#B026FF]/12 p-4">
                <div className="text-[11px] font-medium text-[#737373]">{t("profile.availableBalance")}</div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold tracking-tight text-[#B026FF] tabular-nums">
                    {(credits?.balance ?? 0).toLocaleString()}
                  </span>
                  <span className="text-xs font-semibold text-[#B026FF]/80">{t("common.credits")}</span>
                </div>
                <div className="mt-3 pt-3 border-t border-[#B026FF]/15 grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-[#737373]">{isKm ? "ទទួលបានសរុប" : "Total earned"}</span>
                    <div className="font-bold text-[#D896FF] tabular-nums mt-0.5">
                      +{Number(totalEarned).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <span className="text-[#737373]">{isKm ? "បានប្រើប្រាស់" : "Total spent"}</span>
                    <div className="font-bold text-[#171717] tabular-nums mt-0.5">
                      {Number(totalSpent).toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto studio-scroll pr-0.5">
                {transactions.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D4D4D8] px-3.5 py-4 text-center text-xs text-[#737373]">
                    {isKm ? "មិនទាន់មានប្រតិបត្តិការក្រេឌីតទេ" : "No credit transactions yet."}
                  </div>
                ) : (
                  transactions.map((tx: any) => {
                    const isPositive = tx.amount >= 0;
                    return (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`h-7 w-7 rounded-lg inline-flex items-center justify-center shrink-0 ${
                              isPositive
                                ? "bg-[#B026FF]/10 text-[#D896FF]"
                                : "bg-[#FF2BD6]/10 text-[#FF8CE8]"
                            }`}
                          >
                            {isPositive ? (
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="font-medium text-[#171717] truncate">{tx.description}</div>
                            {tx.created_at && (
                              <div className="text-[10px] text-[#737373] mt-0.5">
                                {new Date(tx.created_at).toLocaleDateString(isKm ? "km-KH" : "en-US", {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                        <span
                          className={`font-bold tabular-nums shrink-0 rounded-md px-2 py-0.5 text-[11px] ${
                            isPositive
                              ? "bg-[#B026FF]/10 text-[#D896FF]"
                              : "bg-[#FF2BD6]/10 text-[#FF8CE8]"
                          }`}
                        >
                          {isPositive ? `+${tx.amount}` : tx.amount}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Notifications */}
            <section id="notifications" className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="font-bold text-sm text-[#171717] flex items-center gap-2">
                  <span className="h-7 w-7 rounded-lg bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] inline-flex items-center justify-center">
                    <Bell className="h-3.5 w-3.5" />
                  </span>
                  <span>{t("profile.notifications")}</span>
                </h2>
                <span className="rounded-md bg-[#FAFAFA] border border-[#E5E7EB] px-2 py-0.5 text-[11px] font-semibold text-[#737373] tabular-nums">
                  {notifications.length}
                </span>
              </div>

              {notifications.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D4D4D8] px-4 py-5 text-center text-xs text-[#737373]">
                  {t("profile.noNotifications")}
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto studio-scroll pr-0.5">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs"
                    >
                      <div className="font-semibold text-[#171717]">{n.title}</div>
                      <div className="text-[11px] text-[#737373] mt-0.5 leading-relaxed">{n.message}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
