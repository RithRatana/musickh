"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Cpu,
  CreditCard,
  KeyRound,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useI18n } from "@/i18n/I18nProvider";
import { useToast } from "@/components/ToastProvider";
import { apiFetch } from "@/lib/api";
import { AdminSelect } from "@/components/AdminSelect";

type ProviderKey =
  | "google_oauth"
  | "facebook_oauth"
  | "discord_oauth"
  | "smtp_email"
  | "cloudflare_r2"
  | "runpod_gpu"
  | "payment_gateway";

interface CustomServiceItem {
  slug: string;
  name: string;
  category: string;
  enabled: boolean;
  endpoint_url: string;
  public_key: string;
  notes: string;
  secret_hint: string | null;
  configured: boolean;
  updated_at: string | null;
  updated_by: string | null;
}

interface VaultItem {
  provider: ProviderKey;
  enabled: boolean;
  configured: boolean;
  source: "dashboard" | "env" | "not_configured";
  public: Record<string, string>;
  secret_hints: Record<string, string | null>;
  updated_at: string | null;
  updated_by: string | null;
}

interface FieldDef {
  key: string;
  labelKm: string;
  labelEn: string;
  placeholder: string;
  secret?: boolean;
  multiline?: boolean;
  options?: readonly { value: string; label: string; dot?: string }[];
}

function getGpuProviderShortLabel(providerVal?: string): string {
  const v = String(providerVal || "").trim().toLowerCase();
  if (v === "vast_ai" || v === "vastai" || v === "vast") return "Vast.ai GPU";
  if (v === "runpod_pod" || v === "runpod") return "RunPod GPU";
  if (v === "self_hosted" || v === "self-hosted") return "Self-Hosted GPU";
  if (v === "lambda_labs" || v === "lambda") return "Lambda GPU";
  return "GPU Worker";
}

const PROVIDER_META: Record<
  ProviderKey,
  {
    titleKm: string;
    titleEn: string;
    shortLabel: string;
    descKm: string;
    descEn: string;
    callbackPath?: string;
    fields: FieldDef[];
  }
> = {
  google_oauth: {
    titleKm: "Google OAuth / Sign-In",
    titleEn: "Google OAuth / Sign-In",
    shortLabel: "Google",
    descKm: "អនុញ្ញាតឱ្យអ្នកប្រើចូលគណនី MusicKH AI តាមគណនី Google ដោយផ្ទាល់។",
    descEn: "Allow customers to sign in to MusicKH AI using their Google account.",
    callbackPath: "/api/v1/auth/oauth/google/callback",
    fields: [
      { key: "client_id", labelKm: "Google Client ID", labelEn: "Google Client ID", placeholder: "1234567890-xxxx.apps.googleusercontent.com" },
      { key: "client_secret", labelKm: "Google Client Secret", labelEn: "Google Client Secret", placeholder: "GOCSPX-...", secret: true },
    ],
  },
  facebook_oauth: {
    titleKm: "Facebook OAuth / Sign-In",
    titleEn: "Facebook OAuth / Sign-In",
    shortLabel: "Facebook",
    descKm: "ភ្ជាប់ Facebook Login សម្រាប់អ្នកប្រើប្រាស់លើវេបសាយ និង Studio។",
    descEn: "Enable Facebook Login for public website and Studio users.",
    callbackPath: "/api/v1/auth/oauth/facebook/callback",
    fields: [
      { key: "app_id", labelKm: "Facebook App ID", labelEn: "Facebook App ID", placeholder: "123456789012345" },
      { key: "app_secret", labelKm: "Facebook App Secret", labelEn: "Facebook App Secret", placeholder: "••••••••••••", secret: true },
    ],
  },
  smtp_email: {
    titleKm: "SMTP Email Delivery",
    titleEn: "SMTP Email Delivery",
    shortLabel: "SMTP Email",
    descKm: "កំណត់ម៉ាស៊ីនមេ SMTP ដើម្បីផ្ញើអ៊ីមែល Verify Account, Reset Password និងអញ្ជើញ Admin។",
    descEn: "Configure SMTP server for verification emails, password resets, and admin invitations.",
    fields: [
      { key: "host", labelKm: "SMTP Host", labelEn: "SMTP Host", placeholder: "smtp.resend.com / smtp.gmail.com" },
      { key: "port", labelKm: "SMTP Port", labelEn: "SMTP Port", placeholder: "587" },
      { key: "username", labelKm: "SMTP Username", labelEn: "SMTP Username", placeholder: "resend / noreply@musickh.com" },
      { key: "from_email", labelKm: "អ៊ីមែលផ្ញើចេញ (From)", labelEn: "From Email", placeholder: "MusicKH AI <noreply@musickh.com>" },
      { key: "password", labelKm: "SMTP Password / API Key", labelEn: "SMTP Password / API Key", placeholder: "re_...", secret: true },
    ],
  },
  cloudflare_r2: {
    titleKm: "Cloudflare R2 Storage",
    titleEn: "Cloudflare R2 Storage",
    shortLabel: "Cloudflare R2",
    descKm: "កំណត់ Cloudflare R2 Object Storage សម្រាប់រក្សាទុកឯកសារចម្រៀង និងសំឡេងលើ Cloud។",
    descEn: "Configure Cloudflare R2 object storage for generated songs and audio stems.",
    fields: [
      { key: "account_id", labelKm: "Cloudflare Account ID", labelEn: "Cloudflare Account ID", placeholder: "32-char hex account ID" },
      { key: "bucket_name", labelKm: "R2 Bucket Name", labelEn: "R2 Bucket Name", placeholder: "musickh-audio-prod" },
      { key: "public_url", labelKm: "Public CDN URL (ជម្រើស)", labelEn: "Public CDN URL (optional)", placeholder: "https://media.musickh.com" },
      { key: "access_key_id", labelKm: "R2 Access Key ID", labelEn: "R2 Access Key ID", placeholder: "Access key ID" },
      { key: "secret_access_key", labelKm: "R2 Secret Access Key", labelEn: "R2 Secret Access Key", placeholder: "••••••••••••", secret: true },
    ],
  },
  runpod_gpu: {
    titleKm: "GPU Inference Worker (Vast.ai / RunPod / Self-Hosted)",
    titleEn: "GPU Inference Worker (Vast.ai / RunPod / Self-Hosted)",
    shortLabel: "GPU Worker",
    descKm: "ភ្ជាប់ និងប្ដូរម៉ាស៊ីន GPU ពិត (Vast.ai, RunPod ឬ Self-Hosted) សម្រាប់ Demucs, SoulX-SVC និង RVC v2 ដោយផ្ទាល់។",
    descEn: "Connect or switch your live GPU inference server (Vast.ai, RunPod, or Self-Hosted) for Demucs, SoulX-SVC & RVC v2.",
    fields: [
      {
        key: "provider",
        labelKm: "ក្រុមហ៊ុនម៉ាស៊ីន GPU (ប្ដូរបានគ្រប់ពេល)",
        labelEn: "GPU Provider (Switchable)",
        placeholder: "vast_ai",
        options: [
          { value: "vast_ai", label: "Vast.ai GPU (RTX 4090 / Cloud)", dot: "bg-emerald-400" },
          { value: "runpod_pod", label: "RunPod Dedicated Pod", dot: "bg-[#EC168C]" },
          { value: "self_hosted", label: "Self-Hosted NVIDIA GPU Server", dot: "bg-[#00B8CC]" },
          { value: "lambda_labs", label: "Lambda Labs / Custom GPU", dot: "bg-purple-400" },
        ],
      },
      { key: "worker_url", labelKm: "GPU Worker Endpoint URL", labelEn: "GPU Worker Endpoint URL", placeholder: "http://175.155.64.164:19910" },
      { key: "gpu_type_id", labelKm: "ប្រភេទម៉ាស៊ីន GPU", labelEn: "GPU Hardware", placeholder: "NVIDIA GeForce RTX 4090" },
      { key: "pod_template_id", labelKm: "Instance / Pod ID (ជម្រើស)", labelEn: "Instance / Pod ID (optional)", placeholder: "64543568" },
      { key: "api_key", labelKm: "Provider API Key (ជម្រើស)", labelEn: "Provider API Key (optional)", placeholder: "API key...", secret: true },
      { key: "shared_secret", labelKm: "Worker Shared Secret (X-Worker-Secret)", labelEn: "Worker Shared Secret", placeholder: "••••••••••••", secret: true },
    ],
  },
  payment_gateway: {
    titleKm: "Payment Gateway (ABA PayWay / Stripe)",
    titleEn: "Payment Gateway (ABA PayWay / Stripe)",
    shortLabel: "Payments",
    descKm: "កំណត់ប្រព័ន្ធទូទាត់ (ABA PayWay / Stripe) សម្រាប់ទទួលការជាវ និងទិញក្រេឌីតលើវេបសាយ។",
    descEn: "Configure payment gateway credentials (ABA PayWay / Stripe) for subscriptions and credit packs.",
    fields: [
      { key: "gateway", labelKm: "ឈ្មោះ Gateway", labelEn: "Gateway Provider", placeholder: "aba_payway / stripe" },
      { key: "merchant_id", labelKm: "Merchant ID / Account ID", labelEn: "Merchant ID", placeholder: "ec_musickh_prod" },
      { key: "public_key", labelKm: "Public Key / Publishable Key", labelEn: "Public Key", placeholder: "pk_live_..." },
      { key: "currency", labelKm: "រូបិយប័ណ្ណ (Currency)", labelEn: "Currency", placeholder: "USD / KHR" },
      { key: "api_secret", labelKm: "API Secret Key", labelEn: "API Secret Key", placeholder: "sk_live_...", secret: true },
      { key: "webhook_secret", labelKm: "Webhook HMAC Secret", labelEn: "Webhook HMAC Secret", placeholder: "whsec_...", secret: true },
    ],
  },
  discord_oauth: {
    titleKm: "Discord OAuth / Sign-In",
    titleEn: "Discord OAuth / Sign-In",
    shortLabel: "Discord",
    descKm: "ភ្ជាប់ Discord Login សម្រាប់អ្នកប្រើប្រាស់សហគមន៍តន្ត្រី។",
    descEn: "Enable Discord OAuth sign-in for community users.",
    callbackPath: "/api/v1/auth/oauth/discord/callback",
    fields: [
      { key: "client_id", labelKm: "Discord Client ID", labelEn: "Discord Client ID", placeholder: "123456789012345678" },
      { key: "client_secret", labelKm: "Discord Client Secret", labelEn: "Discord Client Secret", placeholder: "••••••••••••", secret: true },
    ],
  },
};

const PROVIDER_ORDER: ProviderKey[] = [
  "google_oauth",
  "facebook_oauth",
  "discord_oauth",
  "smtp_email",
  "cloudflare_r2",
  "runpod_gpu",
  "payment_gateway",
];

export function AdminIntegrationsVaultView() {
  const { locale } = useI18n();
  const isKm = locale === "km";
  const { pushToast } = useToast();
  const pushToastRef = useRef(pushToast);
  useEffect(() => {
    pushToastRef.current = pushToast;
  }, [pushToast]);

  const [items, setItems] = useState<VaultItem[]>([]);
  const [customItems, setCustomItems] = useState<CustomServiceItem[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [clientOrigin, setClientOrigin] = useState("https://api.musickh.com");

  useEffect(() => {
    setClientOrigin(window.location.origin.replace("admin.localhost", "localhost"));
  }, []);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ProviderKey>("google_oauth");
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);
  const [enabledDraft, setEnabledDraft] = useState(true);
  const [publicDraft, setPublicDraft] = useState<Record<string, string>>({});
  const [secretDraft, setSecretDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Add / Edit Custom Service drawer
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [customSlug, setCustomSlug] = useState<string | null>(null);
  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState("other");
  const [customEndpoint, setCustomEndpoint] = useState("");
  const [customPublicKey, setCustomPublicKey] = useState("");
  const [customSecret, setCustomSecret] = useState("");
  const [customNotes, setCustomNotes] = useState("");
  const [customEnabled, setCustomEnabled] = useState(true);
  const [savingCustom, setSavingCustom] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        items: VaultItem[];
        custom_items?: CustomServiceItem[];
        can_edit: boolean;
      }>("/admin/extended/integrations-vault");
      setItems(res.items || []);
      setCustomItems(res.custom_items || []);
      setCanEdit(Boolean(res.can_edit));
    } catch (err) {
      pushToastRef.current(
        err instanceof Error ? err.message : isKm ? "មិនអាចផ្ទុកការតភ្ជាប់បានទេ" : "Failed to load integrations vault",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }, [isKm]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!showAddCustom) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowAddCustom(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showAddCustom]);

  const activeItem = items.find((i) => i.provider === activeTab) || null;
  const meta = PROVIDER_META[activeTab];

  useEffect(() => {
    if (!activeItem) return;
    setEnabledDraft(activeItem.enabled);
    setPublicDraft({ ...activeItem.public });
    setSecretDraft({});
  }, [activeItem]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch(`/admin/extended/integrations-vault/${activeTab}`, {
        method: "PUT",
        body: JSON.stringify({
          enabled: enabledDraft,
          public: publicDraft,
          secrets: secretDraft,
        }),
      });
      pushToast(
        isKm
          ? `បានរក្សាទុក និង Encrypt ការកំណត់ ${meta.shortLabel} រួចរាល់!`
          : `${meta.shortLabel} encrypted credentials saved!`,
        "success",
      );
      setSecretDraft({});
      setModalOpen(false);
      await load();
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : isKm ? "ការរក្សាទុកបរាជ័យ" : "Save failed",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (
      !window.confirm(
        isKm
          ? `លុបការកំណត់ ${meta.shortLabel} ចេញពី Dashboard មែនទេ?`
          : `Clear dashboard credentials for ${meta.shortLabel}?`,
      )
    ) {
      return;
    }
    setClearing(true);
    try {
      await apiFetch(`/admin/extended/integrations-vault/${activeTab}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបការកំណត់ចេញពី Dashboard រួចរាល់" : "Dashboard credentials cleared", "info");
      setModalOpen(false);
      await load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : isKm ? "មិនអាចលុបបានទេ" : "Clear failed", "error");
    } finally {
      setClearing(false);
    }
  };

  const openAddCustom = () => {
    setCustomSlug(null);
    setCustomName("");
    setCustomCategory("other");
    setCustomEndpoint("");
    setCustomPublicKey("");
    setCustomSecret("");
    setCustomNotes("");
    setCustomEnabled(true);
    setShowAddCustom(true);
  };

  const openEditCustom = (svc: CustomServiceItem) => {
    setCustomSlug(svc.slug);
    setCustomName(svc.name);
    setCustomCategory(svc.category);
    setCustomEndpoint(svc.endpoint_url);
    setCustomPublicKey(svc.public_key);
    setCustomSecret("");
    setCustomNotes(svc.notes);
    setCustomEnabled(svc.enabled);
    setShowAddCustom(true);
  };

  const handleSaveCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCustom(true);
    try {
      await apiFetch("/admin/extended/integrations-vault/custom", {
        method: "POST",
        body: JSON.stringify({
          slug: customSlug,
          name: customName,
          category: customCategory,
          endpoint_url: customEndpoint,
          public_key: customPublicKey,
          api_secret: customSecret,
          notes: customNotes,
          enabled: customEnabled,
        }),
      });
      pushToast(
        isKm ? `បានរក្សាទុក Service "${customName}" រួចរាល់!` : `Saved custom service "${customName}"!`,
        "success",
      );
      setShowAddCustom(false);
      await load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : isKm ? "ការរក្សាទុកបរាជ័យ" : "Save failed", "error");
    } finally {
      setSavingCustom(false);
    }
  };

  const handleDeleteCustom = async (svc: CustomServiceItem) => {
    if (
      !window.confirm(
        isKm ? `លុប Service "${svc.name}" មែនទេ?` : `Delete custom service "${svc.name}"?`,
      )
    ) {
      return;
    }
    try {
      await apiFetch(`/admin/extended/integrations-vault/custom/${svc.slug}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុប Service រួចរាល់" : "Custom service deleted", "info");
      await load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : isKm ? "មិនអាចលុបបានទេ" : "Delete failed", "error");
    }
  };

  const callbackUrl = meta.callbackPath ? `${clientOrigin}${meta.callbackPath}` : null;

  const configuredCount = items.filter((i) => i.configured).length;

  return (
    <AdminShell>
      <div className="space-y-5 cascade-children">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#EC168C]">
              {isKm ? "ការកំណត់ប្រព័ន្ធ • ENCRYPTED VAULT" : "SYSTEM INTEGRATIONS • ENCRYPTED VAULT"}
            </p>
            <h1 className="mt-1 text-xl font-bold text-[#F4F4F5]">
              {isKm ? "ការតភ្ជាប់ OAuth, Email & Cloud Storage" : "OAuth, Email & Cloud Integrations"}
            </h1>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              {isKm
                ? "កំណត់ Google / Facebook / Apple OAuth, SMTP Email និង Cloudflare R2 ផ្ទាល់ពីផ្ទាំង Admin (Encrypt ដោយ AES-256-GCM មានប្រសិទ្ធភាពភ្លាមៗ)។"
                : "Configure Google, Facebook & Apple OAuth, SMTP Email, and Cloudflare R2 directly from Admin (AES-256-GCM encrypted, takes effect immediately)."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={openAddCustom}
                className="btn-primary inline-flex h-8.5 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                {isKm ? "បន្ថែម Service" : "Add Service"}
              </button>
            )}
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[#2B2B36] bg-[#18181F] px-3 text-xs font-semibold text-[#D4D4D8] hover:border-[#EC168C]/50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#EC168C] ${loading ? "animate-spin" : ""}`} />
              {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
            </button>
          </div>
        </header>

        {/* Add / Edit Custom Service Modal Popup */}
        {showAddCustom && canEdit && (
          <div
            className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/65 p-4 backdrop-blur-xs"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setShowAddCustom(false);
            }}
          >
          <form
            role="dialog"
            aria-modal="true"
            aria-label={customSlug ? `Edit Service: ${customName}` : "Add New Service"}
            onSubmit={handleSaveCustom}
            className="modal-panel admin-panel w-full max-w-2xl rounded-xl p-6 space-y-4 border-[#EC168C]/40 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#2B2B36] pb-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Plus className="h-4 w-4 text-[#EC168C]" />
                {customSlug
                  ? isKm ? `កែសម្រួល Service: ${customName}` : `Edit Service: ${customName}`
                  : isKm ? "បន្ថែម Service ថ្មី (សម្រាប់ប្ដូរ ឬភ្ជាប់សេវាបន្ថែម)" : "Add New Service (Encrypted Vault)"}
              </h2>
              <button
                type="button"
                onClick={() => setShowAddCustom(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-white/5 hover:text-white"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#D4D4D8]">
                  {isKm ? "ឈ្មោះ Service" : "Service Name"} *
                </label>
                <input
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="ឧ. Bakong KHQR / Vast.ai / Resend / Telegram"
                  className="admin-input w-full h-9.5 rounded-lg px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#D4D4D8]">
                  {isKm ? "ប្រភេទ (Category)" : "Category"}
                </label>
                <AdminSelect
                  value={customCategory}
                  onChange={setCustomCategory}
                  ariaLabel={isKm ? "ប្រភេទ" : "Category"}
                  options={[
                    { value: "oauth", label: "OAuth / Login" },
                    { value: "gpu", label: "GPU / AI Worker" },
                    { value: "storage", label: "Cloud Storage" },
                    { value: "payment", label: "Payment Gateway" },
                    { value: "email", label: "Email / Notifications" },
                    { value: "ai", label: "External AI Provider" },
                    { value: "other", label: isKm ? "ផ្សេងៗ" : "Other" },
                  ]}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#D4D4D8]">
                  Endpoint / Base URL
                </label>
                <input
                  value={customEndpoint}
                  onChange={(e) => setCustomEndpoint(e.target.value)}
                  placeholder="https://api.example.com"
                  className="admin-input w-full h-9.5 rounded-lg px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#D4D4D8]">
                  Public Key / Client ID / Merchant ID
                </label>
                <input
                  value={customPublicKey}
                  onChange={(e) => setCustomPublicKey(e.target.value)}
                  placeholder="client_id / merchant_id..."
                  className="admin-input w-full h-9.5 rounded-lg px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#D4D4D8]">
                  API Secret / Token (AES-256-GCM)
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={customSecret}
                  onChange={(e) => setCustomSecret(e.target.value)}
                  placeholder={customSlug ? (isKm ? "ទុកទទេដើម្បីរក្សា Secret ចាស់" : "Leave blank to keep existing") : "sk_..."}
                  className="admin-input w-full h-9.5 rounded-lg px-3 text-xs font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#D4D4D8]">
                  {isKm ? "កំណត់ចំណាំ" : "Notes"}
                </label>
                <input
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  placeholder={isKm ? "ប្រើសម្រាប់..." : "Used for..."}
                  className="admin-input w-full h-9.5 rounded-lg px-3 text-xs"
                />
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[#2B2B36]">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#D4D4D8]">
                <input
                  type="checkbox"
                  checked={customEnabled}
                  onChange={(e) => setCustomEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#EC168C]"
                />
                {customEnabled ? (isKm ? "បើកប្រើប្រាស់" : "Enabled") : isKm ? "ផ្អាក" : "Disabled"}
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddCustom(false)}
                  className="rounded-lg border border-[#2B2B36] px-3 py-1.5 text-xs font-semibold text-[#A1A1AA] hover:text-white"
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={savingCustom}
                  className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingCustom ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុក Service" : "Save Service"}
                </button>
              </div>
            </div>
          </form>
          </div>
        )}

        {/* Clean Integration Cards Grid — click any card to open Pop-up */}
        <div className="cascade-drop grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PROVIDER_ORDER.map((key) => {
            const item = items.find((i) => i.provider === key);
            const pMeta = PROVIDER_META[key];
            const cardLabel =
              key === "runpod_gpu"
                ? getGpuProviderShortLabel(item?.public?.provider)
                : pMeta.shortLabel;
            const CardIcon =
              key === "smtp_email"
                ? Mail
                : key === "cloudflare_r2"
                ? Cloud
                : key === "runpod_gpu"
                ? Cpu
                : key === "payment_gateway"
                ? CreditCard
                : KeyRound;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveTab(key);
                  setModalOpen(true);
                }}
                className="admin-panel group rounded-xl p-4 text-left transition hover:border-[#EC168C]/55 hover:bg-[#1A1A22] flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                        item?.configured
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                          : "border-[#EC168C]/25 bg-[#EC168C]/10 text-[#EC168C]"
                      }`}
                    >
                      <CardIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{cardLabel}</div>
                      <div className="mt-0.5 text-[10px] font-semibold">
                        {item?.configured ? (
                          <span className="text-emerald-400">
                            {item.source === "dashboard"
                              ? isKm ? "បានកំណត់ (Dashboard)" : "Configured (Dashboard)"
                              : isKm ? "បានកំណត់ (.env)" : "Configured (.env)"}
                          </span>
                        ) : (
                          <span className="text-amber-400">{isKm ? "មិនទាន់កំណត់" : "Not Configured"}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`mt-1 h-2 w-2 rounded-full shrink-0 ${
                      item?.configured ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" : "bg-amber-400"
                    }`}
                  />
                </div>
                <p className="text-[11px] text-[#A1A1AA] line-clamp-2 leading-relaxed">
                  {isKm ? pMeta.descKm : pMeta.descEn}
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-[#2B2B36]/70 text-[11px] font-semibold text-[#A1A1AA] group-hover:text-[#EC168C] transition">
                  <span>{isKm ? "ចុចដើម្បីកំណត់" : "Configure"}</span>
                  <span>→</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Vault Security Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2B2B36] bg-[#14141A] px-4 py-2.5 text-[11px] text-[#A1A1AA]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>
              {isKm
                ? `AES-256-GCM Encrypted at Rest · បានកំណត់ ${configuredCount}/${PROVIDER_ORDER.length} សេវា`
                : `AES-256-GCM Encrypted at Rest · ${configuredCount}/${PROVIDER_ORDER.length} services configured`}
            </span>
          </div>
          <span className="text-[#71717A]">
            {isKm ? "ចុចលើកាតណាមួយដើម្បីបើកការកំណត់" : "Click any integration card above to configure"}
          </span>
        </div>

        {/* Active Integration Configuration Pop-up Modal */}
        {modalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setModalOpen(false);
            }}
          >
            <section className="admin-panel popover-enter relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl p-6 space-y-5 shadow-2xl border border-[#2B2B36] bg-[#14141A]">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#2B2B36] pb-4">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#EC168C]/30 bg-[#EC168C]/10 text-[#EC168C]">
                    {activeTab === "smtp_email" ? (
                      <Mail className="h-5 w-5" />
                    ) : activeTab === "cloudflare_r2" ? (
                      <Cloud className="h-5 w-5" />
                    ) : activeTab === "runpod_gpu" ? (
                      <Cpu className="h-5 w-5" />
                    ) : activeTab === "payment_gateway" ? (
                      <CreditCard className="h-5 w-5" />
                    ) : (
                      <KeyRound className="h-5 w-5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold text-white">
                        {activeTab === "runpod_gpu"
                          ? getGpuProviderShortLabel(publicDraft.provider || activeItem?.public?.provider)
                          : isKm
                          ? meta.titleKm
                          : meta.titleEn}
                      </h2>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                          activeItem?.configured
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {activeItem?.configured
                          ? activeItem.source === "dashboard"
                            ? "Configured · Dashboard"
                            : "Configured · .env"
                          : "Not Configured"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#A1A1AA]">{isKm ? meta.descKm : meta.descEn}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {canEdit && (
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#D4D4D8]">
                      <input
                        type="checkbox"
                        checked={enabledDraft}
                        onChange={(e) => setEnabledDraft(e.target.checked)}
                        className="h-4 w-4 accent-[#EC168C]"
                      />
                      {enabledDraft ? (isKm ? "បើកប្រើប្រាស់" : "Enabled") : isKm ? "ផ្អាក" : "Disabled"}
                    </label>
                  )}
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    aria-label="Close"
                    className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-white/10 hover:text-white transition"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* 1-Click Callback URL for OAuth providers */}
              {callbackUrl && (
                <div className="rounded-xl border border-[#2B2B36] bg-[#18181F] p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                      Authorized Redirect / Callback URL
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-[#00B8CC] truncate">{callbackUrl}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(callbackUrl);
                      setCopiedUrl(true);
                      setTimeout(() => setCopiedUrl(false), 1800);
                    }}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#2B2B36] bg-[#14141A] px-2.5 text-[11px] font-semibold text-white hover:border-[#00B8CC]/50 transition"
                  >
                    {copiedUrl ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3 text-[#00B8CC]" />}
                    {copiedUrl ? (isKm ? "បានចម្លង" : "Copied") : isKm ? "ចម្លង URL" : "Copy URL"}
                  </button>
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  {meta.fields.map((field) => {
                    const hint = field.secret ? activeItem?.secret_hints?.[field.key] : null;
                    return (
                      <div key={field.key} className={field.multiline ? "sm:col-span-2" : ""}>
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <label className="text-[11px] font-semibold text-[#D4D4D8]">
                            {isKm ? field.labelKm : field.labelEn}
                          </label>
                          {field.secret && hint && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                              <Lock className="h-2.5 w-2.5" /> {hint}
                            </span>
                          )}
                        </div>
                        {field.multiline ? (
                          <textarea
                            rows={4}
                            disabled={!canEdit}
                            value={secretDraft[field.key] || ""}
                            onChange={(e) => setSecretDraft((s) => ({ ...s, [field.key]: e.target.value }))}
                            placeholder={
                              hint
                                ? isKm ? "ទុកទទេដើម្បីរក្សា Secret ចាស់..." : "Leave blank to keep existing secret..."
                                : field.placeholder
                            }
                            className="admin-input w-full rounded-lg px-3 py-2 text-xs font-mono"
                          />
                        ) : field.secret ? (
                          <input
                            type="password"
                            autoComplete="new-password"
                            disabled={!canEdit}
                            value={secretDraft[field.key] || ""}
                            onChange={(e) => setSecretDraft((s) => ({ ...s, [field.key]: e.target.value }))}
                            placeholder={
                              hint
                                ? isKm ? "ទុកទទេដើម្បីរក្សា Secret ចាស់..." : "Leave blank to keep existing secret..."
                                : field.placeholder
                            }
                            className="admin-input w-full h-9.5 rounded-lg px-3 text-xs font-mono"
                          />
                        ) : field.options && field.options.length > 0 ? (
                          <AdminSelect
                            size="md"
                            disabled={!canEdit}
                            value={publicDraft[field.key] || field.options[0].value}
                            ariaLabel={isKm ? field.labelKm : field.labelEn}
                            onChange={(next) => setPublicDraft((p) => ({ ...p, [field.key]: next }))}
                            options={field.options}
                          />
                        ) : (
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={publicDraft[field.key] || ""}
                            onChange={(e) => setPublicDraft((p) => ({ ...p, [field.key]: e.target.value }))}
                            placeholder={field.placeholder}
                            className="admin-input w-full h-9.5 rounded-lg px-3 text-xs"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2B2B36] pt-4">
                  <div className="flex items-center gap-2 text-[11px] text-[#A1A1AA]">
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>AES-256-GCM Encrypted</span>
                  </div>

                  {canEdit ? (
                    <div className="flex items-center gap-2">
                      {activeItem?.source === "dashboard" && (
                        <button
                          type="button"
                          disabled={clearing}
                          onClick={() => void handleClear()}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-500/30 px-3 text-xs font-semibold text-rose-300 hover:bg-rose-500/10 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {clearing ? (isKm ? "កំពុងលុប..." : "Clearing...") : isKm ? "លុបការកំណត់" : "Clear"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setModalOpen(false)}
                        className="inline-flex h-9 items-center rounded-lg border border-[#2B2B36] px-3.5 text-xs font-semibold text-[#A1A1AA] hover:text-white transition"
                      >
                        {isKm ? "បិទ" : "Close"}
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold disabled:opacity-50"
                      >
                        {saving ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        {saving ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុក (Encrypt)" : "Save Encrypted"}
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-amber-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isKm ? "ត្រូវការសិទ្ធិ SUPER_ADMIN ដើម្បីកែប្រែ" : "Requires SUPER_ADMIN to edit"}
                    </span>
                  )}
                </div>
              </form>
            </section>
          </div>
        )}

        {/* Custom / Added Services Table */}
        {customItems.length > 0 && (
          <section className="admin-panel overflow-hidden rounded-xl">
            <div className="flex items-center justify-between border-b border-[#2B2B36] px-4 py-3">
              <h2 className="text-sm font-bold text-white">
                {isKm ? "Service បន្ថែមដោយអ្នកគ្រប់គ្រង" : "Custom Added Services"} ({customItems.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-[#2B2B36] bg-[#14141A] text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <tr>
                    <th className="px-4 py-2.5">{isKm ? "ឈ្មោះ Service" : "Service"}</th>
                    <th className="px-3 py-2.5">{isKm ? "ប្រភេទ" : "Category"}</th>
                    <th className="px-3 py-2.5">Endpoint / ID</th>
                    <th className="px-3 py-2.5">Secret</th>
                    <th className="px-3 py-2.5">{isKm ? "ស្ថានភាព" : "Status"}</th>
                    <th className="px-4 py-2.5 text-right">{isKm ? "សកម្មភាព" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2B2B36]">
                  {customItems.map((svc) => (
                    <tr key={svc.slug} className="transition hover:bg-white/[0.025]">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-white">{svc.name}</div>
                        {svc.notes && <div className="text-[10px] text-[#A1A1AA]">{svc.notes}</div>}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-md bg-[#1E1E28] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#D4D4D8]">
                          {svc.category}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 max-w-[220px] truncate font-mono text-[10px] text-[#00B8CC]">
                        {svc.endpoint_url || svc.public_key || "—"}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[10px] text-emerald-300">
                        {svc.secret_hint || "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                            svc.enabled
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-amber-500/15 text-amber-300"
                          }`}
                        >
                          {svc.enabled ? (isKm ? "សកម្ម" : "Active") : isKm ? "ផ្អាក" : "Paused"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {canEdit ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditCustom(svc)}
                              className="rounded-md border border-[#2B2B36] px-2 py-1 text-[10px] font-semibold text-[#D4D4D8] hover:border-[#EC168C]/50 hover:text-white"
                            >
                              {isKm ? "កែ" : "Edit"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteCustom(svc)}
                              className="rounded-md border border-rose-500/30 px-2 py-1 text-[10px] font-semibold text-rose-300 hover:bg-rose-500/10"
                            >
                              {isKm ? "លុប" : "Delete"}
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-[#71717A]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </AdminShell>
  );
}
