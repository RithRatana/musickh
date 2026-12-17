"use client";

import React, { useEffect, useState } from "react";
import { BellRing, CheckCircle2, Save, Send, Webhook } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useI18n } from "@/i18n/I18nProvider";
import { useToast } from "@/components/ToastProvider";

interface AlertChannelsView {
  telegram: {
    enabled: boolean;
    configured: boolean;
    bot_token_masked: string;
    chat_id: string;
  };
  webhook: {
    enabled: boolean;
    configured: boolean;
    url_masked: string;
  };
  notify_on_failed_jobs: boolean;
  notify_on_security_alerts: boolean;
}

export function AdminAlertChannelsPanel() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();

  const [data, setData] = useState<AlertChannelsView | null>(null);
  const [telegramEnabled, setTelegramEnabled] = useState(false);
  const [telegramToken, setTelegramToken] = useState("");
  const [telegramChatId, setTelegramChatId] = useState("");
  const [webhookEnabled, setWebhookEnabled] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [notifyFailedJobs, setNotifyFailedJobs] = useState(true);
  const [notifySecurity, setNotifySecurity] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [channelsUnavailable, setChannelsUnavailable] = useState(false);
  const [channelsLoading, setChannelsLoading] = useState(true);

  const loadChannels = async () => {
    try {
      const res = await apiFetch<AlertChannelsView>("/admin/alerts/channels");
      setData(res);
      setLoadError(null);
      setChannelsUnavailable(false);
      setTelegramEnabled(res.telegram.enabled);
      setTelegramChatId(res.telegram.chat_id || "");
      setWebhookEnabled(res.webhook.enabled);
      setNotifyFailedJobs(res.notify_on_failed_jobs);
      setNotifySecurity(res.notify_on_security_alerts);
    } catch (error) {
      const status = (error as Error & { status?: number }).status;
      if (status === 403 || status === 404) {
        setChannelsUnavailable(true);
        return;
      }
      setLoadError(error instanceof Error ? error.message : String(error));
    } finally {
      setChannelsLoading(false);
    }
  };

  useEffect(() => {
    void loadChannels();
  }, []);

  if (channelsLoading || channelsUnavailable || loadError) {
    return (
      <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4">
        <div className="flex items-center gap-2">
          <BellRing className="h-4 w-4 text-zinc-500" />
          <h3 className="text-xs font-bold text-[var(--vc-text-strong)]">
            {isKm ? "ការជូនដំណឹងផ្ទាល់" : "Real-Time Incident Alert Channels"}
          </h3>
        </div>
        <p className={`mt-2 text-xs ${channelsUnavailable ? "text-zinc-500" : "text-rose-400"}`}>
          {channelsLoading
            ? isKm
              ? "កំពុងផ្ទុកការកំណត់ការជូនដំណឹង..."
              : "Loading alert channels..."
            : channelsUnavailable
            ? isKm
              ? "មិនទាន់កំណត់ឆានែលការជូនដំណឹងទេ"
              : "Alert channels not configured yet"
            : `${isKm ? "មិនអាចផ្ទុក Alert Channels បានទេ" : "Unable to load alert channels"}: ${loadError}`}
        </p>
      </div>
    );
  }

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await apiFetch<AlertChannelsView>("/admin/alerts/channels", {
        method: "PUT",
        body: JSON.stringify({
          telegram_enabled: telegramEnabled,
          telegram_bot_token: telegramToken.trim() || undefined,
          telegram_chat_id: telegramChatId.trim(),
          webhook_enabled: webhookEnabled,
          webhook_url: webhookUrl.trim() || undefined,
          notify_on_failed_jobs: notifyFailedJobs,
          notify_on_security_alerts: notifySecurity,
        }),
      });
      setData(res);
      setTelegramToken("");
      setWebhookUrl("");
      pushToast(isKm ? "បានរក្សាទុកការកំណត់ការជូនដំណឹងផ្ទាល់" : "Alert channels saved", "success");
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Failed to save alert channels", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await apiFetch<{ results: Record<string, { ok?: boolean; status?: string; error?: string }> }>(
        "/admin/alerts/test",
        { method: "POST" }
      );
      const tgOk = res.results?.telegram?.ok;
      const whOk = res.results?.webhook?.ok;
      if (tgOk || whOk) {
        pushToast(isKm ? "បានផ្ញើសារសាកល្បងជោគជ័យ!" : "Test alert delivered successfully!", "success");
      } else {
        pushToast(
          isKm
            ? "មិនទាន់បានកំណត់ Telegram ឬ Webhook នៅឡើយទេ (Not Configured)"
            : "No active Telegram or Webhook channel configured yet.",
          "info"
        );
      }
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : "Test alert failed", "error");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--vc-border)] pb-3">
        <div className="flex items-center gap-2">
          <BellRing className="h-4 w-4 text-[var(--vc-muted)]" />
          <div>
            <h3 className="text-xs font-bold text-[var(--vc-text-strong)]">
              {isKm ? "ការជូនដំណឹងផ្ទាល់ (Telegram Bot & Webhook)" : "Real-Time Incident Alert Channels (Telegram & Webhook)"}
            </h3>
            <p className="text-[11px] text-[var(--vc-muted)]">
              {isKm
                ? "ផ្ញើការព្រមានភ្លាមៗទៅ Telegram ឬ Slack/Discord ពេលមានការងារបរាជ័យ ឬបញ្ហាសុវត្ថិភាព"
                : "Dispatch instant alerts to Telegram or Slack/Discord on failed GPU jobs or security events."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleTest()}
            disabled={testing}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-[11px] font-semibold text-[#D4D4D8] hover:border-[var(--vc-border-hover)] hover:text-white disabled:opacity-50 transition"
          >
            <Send className="h-3 w-3 text-[var(--vc-muted)]" />
            {testing ? (isKm ? "កំពុងផ្ញើ..." : "Testing...") : isKm ? "សាកល្បងផ្ញើ" : "Send Test"}
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold disabled:opacity-50"
          >
            <Save className="h-3 w-3" />
            {saving ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុក" : "Save"}
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {/* Telegram Bot */}
        <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vc-text-strong)]">
              <Send className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
              Telegram Bot
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--vc-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={telegramEnabled}
                onChange={(e) => setTelegramEnabled(e.target.checked)}
                className="accent-[#3B82F6]"
              />
              {telegramEnabled ? (isKm ? "បើក" : "Enabled") : isKm ? "បិទ" : "Disabled"}
            </label>
          </div>

          <div className="space-y-2">
            <input
              type="password"
              value={telegramToken}
              onChange={(e) => setTelegramToken(e.target.value)}
              placeholder={
                data?.telegram?.configured
                  ? `Token: ${data.telegram.bot_token_masked}`
                  : isKm
                    ? "Bot Token (ពី @BotFather)"
                    : "Bot Token (from @BotFather)"
              }
              className="admin-input w-full h-8.5 rounded-lg px-3 text-xs"
            />
            <input
              type="text"
              value={telegramChatId}
              onChange={(e) => setTelegramChatId(e.target.value)}
              placeholder={isKm ? "Telegram Chat ID (ឧ. -100123456789)" : "Telegram Chat ID (e.g. -100123456789)"}
              className="admin-input w-full h-8.5 rounded-lg px-3 text-xs"
            />
          </div>

          <div className="text-[10px] text-[var(--vc-muted)] flex items-center gap-1.5">
            <CheckCircle2 className={`h-3 w-3 ${data?.telegram?.configured ? "text-[var(--vc-muted)]" : "text-zinc-600"}`} />
            {data?.telegram?.configured
              ? isKm ? "បានកំណត់រួចរាល់" : "Configured"
              : isKm ? "មិនទាន់កំណត់ (Not Configured)" : "Not Configured"}
          </div>
        </div>

        {/* Generic HTTPS Webhook (Slack / Discord) */}
        <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vc-text-strong)]">
              <Webhook className="h-3.5 w-3.5 text-[var(--vc-muted)]" />
              Slack / Discord Webhook
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--vc-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={webhookEnabled}
                onChange={(e) => setWebhookEnabled(e.target.checked)}
                className="accent-[#3B82F6]"
              />
              {webhookEnabled ? (isKm ? "បើក" : "Enabled") : isKm ? "បិទ" : "Disabled"}
            </label>
          </div>

          <input
            type="url"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder={
              data?.webhook?.configured
                ? `Webhook: ${data.webhook.url_masked}`
                : "https://hooks.slack.com/services/... or Discord Webhook"
            }
            className="admin-input w-full h-8.5 rounded-lg px-3 text-xs"
          />

          <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-[var(--vc-muted)]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyFailedJobs}
                onChange={(e) => setNotifyFailedJobs(e.target.checked)}
                className="accent-[#3B82F6]"
              />
              {isKm ? "ព្រមានការងារ AI បរាជ័យ" : "Failed AI jobs"}
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={notifySecurity}
                onChange={(e) => setNotifySecurity(e.target.checked)}
                className="accent-[#3B82F6]"
              />
              {isKm ? "ព្រមានសុវត្ថិភាព" : "Security alerts"}
            </label>
          </div>

          <div className="text-[10px] text-[var(--vc-muted)] flex items-center gap-1.5">
            <CheckCircle2 className={`h-3 w-3 ${data?.webhook?.configured ? "text-[var(--vc-muted)]" : "text-zinc-600"}`} />
            {data?.webhook?.configured
              ? isKm ? "បានកំណត់រួចរាល់" : "Configured"
              : isKm ? "មិនទាន់កំណត់ (Not Configured)" : "Not Configured"}
          </div>
        </div>
      </div>
    </div>
  );
}
