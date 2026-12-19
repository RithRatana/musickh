"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  Boxes,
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
  ShieldAlert,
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
  | "apple_oauth"
  | "discord_oauth"
  | "smtp_email"
  | "cloudflare_r2"
  | "runpod_gpu"
  | "huggingface_hub"
  | "telegram_bot"
  | "cloudflare_turnstile"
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
  options?: readonly { value: string; label: string; group?: string; groupKm?: string; dot?: string }[];
}

const GPU_PROVIDER_SHORT_LABELS: Record<string, string> = {
  local_mac_mps: "Local MacBook (MPS)",
  self_hosted: "Self-Hosted GPU",
  "self-hosted": "Self-Hosted GPU",
  direct_tunnel: "Direct Tunnel GPU",
  google_colab: "Google Colab GPU",
  colab: "Google Colab GPU",
  kaggle_gpu: "Kaggle GPU",
  kaggle: "Kaggle GPU",
  lightning_ai: "Lightning AI",
  huggingface_spaces: "HF Spaces GPU",
  vast_ai: "Vast.ai GPU",
  vastai: "Vast.ai GPU",
  vast: "Vast.ai GPU",
  runpod: "RunPod GPU",
  runpod_pod: "RunPod GPU",
  modal: "Modal GPU",
  salad: "SaladCloud GPU",
  io_net: "io.net GPU",
  akash: "Akash GPU",
  tensordock: "TensorDock GPU",
  paperspace: "Paperspace GPU",
  vultr: "Vultr GPU",
  linode: "Linode GPU",
  datacrunch: "DataCrunch GPU",
  latitude: "Latitude.sh GPU",
  lambda_labs: "Lambda Labs GPU",
  lambda: "Lambda Labs GPU",
  coreweave: "CoreWeave GPU",
  crusoe: "Crusoe GPU",
  nebius: "Nebius AI GPU",
  scaleway: "Scaleway GPU",
  ovhcloud: "OVHcloud GPU",
  together_ai: "Together AI",
  replicate: "Replicate",
  fal_ai: "fal.ai",
  aws_ec2: "AWS EC2 GPU",
  gcp_gce: "Google Cloud GPU",
  azure_gpu: "Azure GPU",
  oracle_oci: "Oracle OCI GPU",
  ibm_cloud: "IBM Cloud GPU",
  alibaba_cloud: "Alibaba Cloud GPU",
  tencent_cloud: "Tencent Cloud GPU",
  custom: "Custom GPU Endpoint",
};

function getGpuProviderShortLabel(providerVal?: string): string {
  const v = String(providerVal || "").trim().toLowerCase();
  return GPU_PROVIDER_SHORT_LABELS[v] || "GPU Worker";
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
      {
        key: "tls_mode",
        labelKm: "ប្រភេទសុវត្ថិភាព (TLS / SSL)",
        labelEn: "TLS / SSL Mode",
        placeholder: "starttls",
        options: [
          { value: "starttls", label: "STARTTLS (Port 587)" },
          { value: "ssl_tls", label: "SSL / TLS (Port 465)" },
          { value: "none", label: "None (Unencrypted)" },
        ],
      },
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
    titleKm: "ម៉ាស៊ីន GPU (Vast.ai / RunPod)",
    titleEn: "GPU Workers (Vast.ai / RunPod)",
    shortLabel: "GPU",
    descKm: "ភ្ជាប់ និងប្ដូរម៉ាស៊ីន GPU ពិត (Vast.ai, RunPod ឬម៉ាស៊ីនផ្ទាល់ខ្លួន) សម្រាប់ការងារ AI ទាំងអស់។",
    descEn: "Connect or switch your live GPU worker (Vast.ai, RunPod, or self-hosted) for AI inference jobs.",
    fields: [
      {
        key: "provider",
        labelKm: "ក្រុមហ៊ុនម៉ាស៊ីន GPU (ប្ដូរបានគ្រប់ពេល)",
        labelEn: "GPU Provider (Switchable)",
        placeholder: "vast_ai",
        options: [
          // 1. Local & Free Notebooks / Tunnels
          { value: "local_mac_mps", label: "Local MacBook / Apple Silicon (MPS / Tunnel)", group: "Local & Free Notebooks / Tunnels", groupKm: "ម៉ាស៊ីនក្នុងស្រុក និង Notebook ឥតគិតថ្លៃ / Tunnel", dot: "bg-emerald-400" },
          { value: "self_hosted", label: "Self-Hosted NVIDIA GPU Server", group: "Local & Free Notebooks / Tunnels", groupKm: "ម៉ាស៊ីនក្នុងស្រុក និង Notebook ឥតគិតថ្លៃ / Tunnel", dot: "bg-emerald-400" },
          { value: "direct_tunnel", label: "Cloudflare / ngrok Direct Tunnel", group: "Local & Free Notebooks / Tunnels", groupKm: "ម៉ាស៊ីនក្នុងស្រុក និង Notebook ឥតគិតថ្លៃ / Tunnel", dot: "bg-emerald-400" },
          { value: "google_colab", label: "Google Colab GPU (T4 / Tunnel)", group: "Local & Free Notebooks / Tunnels", groupKm: "ម៉ាស៊ីនក្នុងស្រុក និង Notebook ឥតគិតថ្លៃ / Tunnel", dot: "bg-emerald-400" },
          { value: "kaggle_gpu", label: "Kaggle GPU (T4 x2 / Tunnel)", group: "Local & Free Notebooks / Tunnels", groupKm: "ម៉ាស៊ីនក្នុងស្រុក និង Notebook ឥតគិតថ្លៃ / Tunnel", dot: "bg-emerald-400" },
          { value: "lightning_ai", label: "Lightning AI Studios", group: "Local & Free Notebooks / Tunnels", groupKm: "ម៉ាស៊ីនក្នុងស្រុក និង Notebook ឥតគិតថ្លៃ / Tunnel", dot: "bg-emerald-400" },
          { value: "huggingface_spaces", label: "Hugging Face Spaces / ZeroGPU", group: "Local & Free Notebooks / Tunnels", groupKm: "ម៉ាស៊ីនក្នុងស្រុក និង Notebook ឥតគិតថ្លៃ / Tunnel", dot: "bg-emerald-400" },

          // 2. Affordable GPU Clouds & Marketplaces
          { value: "vast_ai", label: "Vast.ai (Marketplace)", group: "Affordable GPU Clouds & Marketplaces", groupKm: "Cloud GPU តម្លៃសមរម្យ និងទីផ្សារ GPU", dot: "bg-[var(--vc-text)]" },
          { value: "runpod", label: "RunPod (Pod / Serverless)", group: "Affordable GPU Clouds & Marketplaces", groupKm: "Cloud GPU តម្លៃសមរម្យ និងទីផ្សារ GPU", dot: "bg-[var(--vc-text)]" },
          { value: "runpod_pod", label: "RunPod Dedicated Pod (Legacy)", group: "Affordable GPU Clouds & Marketplaces", groupKm: "Cloud GPU តម្លៃសមរម្យ និងទីផ្សារ GPU", dot: "bg-[var(--vc-text)]" },
          { value: "modal", label: "Modal (Serverless GPU)", group: "Affordable GPU Clouds & Marketplaces", groupKm: "Cloud GPU តម្លៃសមរម្យ និងទីផ្សារ GPU", dot: "bg-[var(--vc-text)]" },
          { value: "salad", label: "SaladCloud (Distributed GPU)", group: "Affordable GPU Clouds & Marketplaces", groupKm: "Cloud GPU តម្លៃសមរម្យ និងទីផ្សារ GPU", dot: "bg-[var(--vc-text)]" },
          { value: "io_net", label: "io.net (Decentralized GPU)", group: "Affordable GPU Clouds & Marketplaces", groupKm: "Cloud GPU តម្លៃសមរម្យ និងទីផ្សារ GPU", dot: "bg-[var(--vc-text)]" },
          { value: "akash", label: "Akash Network (Decentralized GPU)", group: "Affordable GPU Clouds & Marketplaces", groupKm: "Cloud GPU តម្លៃសមរម្យ និងទីផ្សារ GPU", dot: "bg-[var(--vc-text)]" },
          { value: "tensordock", label: "TensorDock", group: "Affordable GPU Clouds & Marketplaces", groupKm: "Cloud GPU តម្លៃសមរម្យ និងទីផ្សារ GPU", dot: "bg-[var(--vc-text)]" },
          { value: "paperspace", label: "DigitalOcean Paperspace", group: "Affordable GPU Clouds & Marketplaces", groupKm: "Cloud GPU តម្លៃសមរម្យ និងទីផ្សារ GPU", dot: "bg-[var(--vc-text)]" },
          { value: "vultr", label: "Vultr Cloud GPU", group: "Affordable GPU Clouds & Marketplaces", groupKm: "Cloud GPU តម្លៃសមរម្យ និងទីផ្សារ GPU", dot: "bg-[var(--vc-text)]" },
          { value: "linode", label: "Akamai / Linode GPU", group: "Affordable GPU Clouds & Marketplaces", groupKm: "Cloud GPU តម្លៃសមរម្យ និងទីផ្សារ GPU", dot: "bg-[var(--vc-text)]" },
          { value: "datacrunch", label: "DataCrunch", group: "Affordable GPU Clouds & Marketplaces", groupKm: "Cloud GPU តម្លៃសមរម្យ និងទីផ្សារ GPU", dot: "bg-[var(--vc-text)]" },
          { value: "latitude", label: "Latitude.sh", group: "Affordable GPU Clouds & Marketplaces", groupKm: "Cloud GPU តម្លៃសមរម្យ និងទីផ្សារ GPU", dot: "bg-[var(--vc-text)]" },

          // 3. Enterprise & Dedicated GPU Clouds
          { value: "lambda_labs", label: "Lambda Labs", group: "Enterprise & Dedicated GPU Clouds", groupKm: "Cloud GPU សហគ្រាស និងម៉ាស៊ីនដាច់ដោយឡែក", dot: "bg-sky-400" },
          { value: "coreweave", label: "CoreWeave", group: "Enterprise & Dedicated GPU Clouds", groupKm: "Cloud GPU សហគ្រាស និងម៉ាស៊ីនដាច់ដោយឡែក", dot: "bg-sky-400" },
          { value: "crusoe", label: "Crusoe Energy Cloud", group: "Enterprise & Dedicated GPU Clouds", groupKm: "Cloud GPU សហគ្រាស និងម៉ាស៊ីនដាច់ដោយឡែក", dot: "bg-sky-400" },
          { value: "nebius", label: "Nebius AI Cloud", group: "Enterprise & Dedicated GPU Clouds", groupKm: "Cloud GPU សហគ្រាស និងម៉ាស៊ីនដាច់ដោយឡែក", dot: "bg-sky-400" },
          { value: "scaleway", label: "Scaleway GPU", group: "Enterprise & Dedicated GPU Clouds", groupKm: "Cloud GPU សហគ្រាស និងម៉ាស៊ីនដាច់ដោយឡែក", dot: "bg-sky-400" },
          { value: "ovhcloud", label: "OVHcloud GPU", group: "Enterprise & Dedicated GPU Clouds", groupKm: "Cloud GPU សហគ្រាស និងម៉ាស៊ីនដាច់ដោយឡែក", dot: "bg-sky-400" },
          { value: "together_ai", label: "Together AI", group: "Enterprise & Dedicated GPU Clouds", groupKm: "Cloud GPU សហគ្រាស និងម៉ាស៊ីនដាច់ដោយឡែក", dot: "bg-sky-400" },
          { value: "replicate", label: "Replicate", group: "Enterprise & Dedicated GPU Clouds", groupKm: "Cloud GPU សហគ្រាស និងម៉ាស៊ីនដាច់ដោយឡែក", dot: "bg-sky-400" },
          { value: "fal_ai", label: "fal.ai", group: "Enterprise & Dedicated GPU Clouds", groupKm: "Cloud GPU សហគ្រាស និងម៉ាស៊ីនដាច់ដោយឡែក", dot: "bg-sky-400" },

          // 4. Hyperscalers
          { value: "aws_ec2", label: "AWS EC2 (g5 / g6 / p4 / p5)", group: "Hyperscalers", groupKm: "Cloud ខ្នាតធំ (Hyperscalers)", dot: "bg-amber-400" },
          { value: "gcp_gce", label: "Google Cloud (GCE / Vertex GPU)", group: "Hyperscalers", groupKm: "Cloud ខ្នាតធំ (Hyperscalers)", dot: "bg-amber-400" },
          { value: "azure_gpu", label: "Microsoft Azure GPU", group: "Hyperscalers", groupKm: "Cloud ខ្នាតធំ (Hyperscalers)", dot: "bg-amber-400" },
          { value: "oracle_oci", label: "Oracle Cloud (OCI GPU)", group: "Hyperscalers", groupKm: "Cloud ខ្នាតធំ (Hyperscalers)", dot: "bg-amber-400" },
          { value: "ibm_cloud", label: "IBM Cloud GPU", group: "Hyperscalers", groupKm: "Cloud ខ្នាតធំ (Hyperscalers)", dot: "bg-amber-400" },
          { value: "alibaba_cloud", label: "Alibaba Cloud GPU", group: "Hyperscalers", groupKm: "Cloud ខ្នាតធំ (Hyperscalers)", dot: "bg-amber-400" },
          { value: "tencent_cloud", label: "Tencent Cloud GPU", group: "Hyperscalers", groupKm: "Cloud ខ្នាតធំ (Hyperscalers)", dot: "bg-amber-400" },
          { value: "custom", label: "Custom GPU Endpoint (Any HTTP/HTTPS)", group: "Hyperscalers", groupKm: "Cloud ខ្នាតធំ (Hyperscalers)", dot: "bg-amber-400" },
        ],
      },
      { key: "worker_url", labelKm: "តំណភ្ជាប់ម៉ាស៊ីន GPU", labelEn: "GPU Endpoint URL", placeholder: "http://175.155.64.164:19910" },
      { key: "gpu_type_id", labelKm: "ប្រភេទម៉ាស៊ីន GPU", labelEn: "GPU Hardware", placeholder: "NVIDIA GeForce RTX 4090" },
      { key: "pod_template_id", labelKm: "លេខសម្គាល់ម៉ាស៊ីន (ស្រេចចិត្ត)", labelEn: "Instance ID (optional)", placeholder: "64543568" },
      { key: "timeout_seconds", labelKm: "រយៈពេលរង់ចាំអតិបរមា (វិនាទី)", labelEn: "Timeout (seconds)", placeholder: "120" },
      { key: "max_concurrent_jobs", labelKm: "ចំនួនការងារដំណើរការព្រមគ្នា", labelEn: "Max Concurrent Jobs", placeholder: "2" },
      { key: "api_key", labelKm: "កូនសោ API (ស្រេចចិត្ត)", labelEn: "Provider API Key (optional)", placeholder: "API key...", secret: true },
      { key: "shared_secret", labelKm: "លេខកូដសម្ងាត់ភ្ជាប់ GPU", labelEn: "Worker Shared Secret", placeholder: "••••••••••••", secret: true },
    ],
  },
  payment_gateway: {
    titleKm: "Payment Gateway (ABA PayWay / Bakong KHQR / Stripe)",
    titleEn: "Payment Gateway (ABA PayWay / Bakong KHQR / Stripe)",
    shortLabel: "Payments",
    descKm: "កំណត់ប្រព័ន្ធទូទាត់ (ABA PayWay / Bakong KHQR / Stripe) សម្រាប់ទទួលការជាវ និងទិញក្រេឌីតលើវេបសាយ។",
    descEn: "Configure payment gateway credentials (ABA PayWay / Bakong KHQR / Stripe) for subscriptions and credit packs.",
    fields: [
      {
        key: "gateway",
        labelKm: "ឈ្មោះ Gateway",
        labelEn: "Gateway Provider",
        placeholder: "aba_payway",
        options: [
          { value: "aba_payway", label: "ABA PayWay (Cambodia)" },
          { value: "bakong_khqr", label: "Bakong KHQR (NBC)" },
          { value: "stripe", label: "Stripe (Global Cards)" },
        ],
      },
      { key: "merchant_id", labelKm: "Merchant ID / Account ID", labelEn: "Merchant ID", placeholder: "ec_musickh_prod" },
      { key: "public_key", labelKm: "Public Key / Publishable Key", labelEn: "Public Key", placeholder: "pk_live_..." },
      { key: "currency", labelKm: "រូបិយប័ណ្ណ (Currency)", labelEn: "Currency", placeholder: "USD / KHR" },
      { key: "api_secret", labelKm: "API Secret Key", labelEn: "API Secret Key", placeholder: "sk_live_...", secret: true },
      { key: "webhook_secret", labelKm: "Webhook HMAC Secret", labelEn: "Webhook HMAC Secret", placeholder: "whsec_...", secret: true },
    ],
  },
  apple_oauth: {
    titleKm: "Apple OAuth / Sign-In",
    titleEn: "Apple OAuth / Sign-In",
    shortLabel: "Apple",
    descKm: "ភ្ជាប់ Sign in with Apple សម្រាប់អ្នកប្រើប្រាស់ iOS, macOS និង Web។",
    descEn: "Enable Sign in with Apple for iOS, macOS, and web customers.",
    callbackPath: "/api/v1/auth/oauth/apple/callback",
    fields: [
      { key: "client_id", labelKm: "Apple Service ID", labelEn: "Service ID", placeholder: "com.musickh.web.signin" },
      { key: "team_id", labelKm: "Apple Team ID", labelEn: "Team ID", placeholder: "A1B2C3D4E5" },
      { key: "key_id", labelKm: "Apple Key ID", labelEn: "Key ID", placeholder: "XYZ1234567" },
      { key: "private_key", labelKm: "Private Key (.p8)", labelEn: "Private Key (.p8)", placeholder: "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----", secret: true, multiline: true },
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
  huggingface_hub: {
    titleKm: "HuggingFace Hub",
    titleEn: "HuggingFace Hub",
    shortLabel: "HuggingFace",
    descKm: "ភ្ជាប់ HuggingFace Token សម្រាប់ទាញយក Model Weights (RVC, Demucs, SoulX)។",
    descEn: "Configure HuggingFace token and default model repo for downloading RVC, Demucs & SoulX weights.",
    fields: [
      { key: "default_repo", labelKm: "Default Model Repo", labelEn: "Default Model Repo", placeholder: "musickh/khmer-rvc-v2" },
      { key: "hf_token", labelKm: "HuggingFace Token (hf_...)", labelEn: "HF Token", placeholder: "hf_...", secret: true },
    ],
  },
  telegram_bot: {
    titleKm: "Telegram Bot Alerts",
    titleEn: "Telegram Bot Alerts",
    shortLabel: "Telegram Bot",
    descKm: "ផ្ញើការជូនដំណឹងផ្ទាល់អំពីប្រព័ន្ធ កំហុស និងការទូទាត់ទៅកាន់ Telegram Admin។",
    descEn: "Send live system, error, and payment alerts directly to your Telegram admin chat.",
    fields: [
      { key: "admin_chat_id", labelKm: "Admin Chat ID", labelEn: "Admin Chat ID", placeholder: "-1001234567890" },
      { key: "bot_token", labelKm: "Telegram Bot Token", labelEn: "Bot Token", placeholder: "123456:ABC-DEF...", secret: true },
    ],
  },
  cloudflare_turnstile: {
    titleKm: "Cloudflare Turnstile",
    titleEn: "Cloudflare Turnstile",
    shortLabel: "Turnstile",
    descKm: "ការពារប្រព័ន្ធ Auth និង Studio ពី Bot ដោយ Cloudflare Turnstile។",
    descEn: "Anti-bot protection for sign-in, sign-up, and Studio generation endpoints.",
    fields: [
      { key: "site_key", labelKm: "Turnstile Site Key", labelEn: "Site Key", placeholder: "0x4AAAAAAA..." },
      { key: "secret_key", labelKm: "Turnstile Secret Key", labelEn: "Secret Key", placeholder: "0x4AAAAAAA...", secret: true },
    ],
  },
};

const PROVIDER_ORDER: ProviderKey[] = [
  "google_oauth",
  "facebook_oauth",
  "apple_oauth",
  "discord_oauth",
  "smtp_email",
  "cloudflare_r2",
  "runpod_gpu",
  "huggingface_hub",
  "telegram_bot",
  "cloudflare_turnstile",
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
  const [clientOrigin, setClientOrigin] = useState("");

  useEffect(() => {
    setClientOrigin(
      process.env.NEXT_PUBLIC_API_ORIGIN ||
        window.location.origin.replace("admin.localhost", "localhost")
    );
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
  const [testingGpu, setTestingGpu] = useState(false);
  const [gpuTestResult, setGpuTestResult] = useState<{
    healthy: boolean;
    ready: boolean;
    detail?: string;
    latency_ms?: number | null;
    cuda_available?: boolean | null;
    gpu_name?: string | null;
    models_loaded?: unknown;
  } | null>(null);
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
    setGpuTestResult(null);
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
          ? `លុប ${meta.shortLabel} មែនទេ?`
          : `Clear dashboard credentials for ${meta.shortLabel}?`,
      )
    ) {
      return;
    }
    setClearing(true);
    try {
      await apiFetch(`/admin/extended/integrations-vault/${activeTab}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបរួចរាល់" : "Credentials deleted", "info");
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
        isKm ? `បានរក្សាទុកសេវា "${customName}" រួចរាល់!` : `Saved custom service "${customName}"!`,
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
        isKm ? `លុបសេវា "${svc.name}" មែនទេ?` : `Delete custom service "${svc.name}"?`,
      )
    ) {
      return;
    }
    try {
      await apiFetch(`/admin/extended/integrations-vault/custom/${svc.slug}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបសេវារួចរាល់" : "Custom service deleted", "info");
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
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--vc-muted)]">
              {isKm ? "ការកំណត់ប្រព័ន្ធ • ឃ្លាំងសុវត្ថិភាព" : "SYSTEM INTEGRATIONS • ENCRYPTED VAULT"}
            </p>
            <h1 className="mt-1 text-xl font-bold text-[var(--vc-text-strong)]">
              {isKm ? "ការតភ្ជាប់សេវា និងឃ្លាំងសុវត្ថិភាព" : "OAuth, Email & Cloud Integrations"}
            </h1>
            <p className="mt-1 text-xs text-[var(--vc-muted)]">
              {isKm
                ? "កំណត់ការភ្ជាប់សេវាខាងក្រៅ អ៊ីមែល ម៉ាស៊ីន GPU និង Cloudflare R2 ផ្ទាល់ពីផ្ទាំងគ្រប់គ្រង (បានអ៊ិនគ្រីបសុវត្ថិភាព AES-256-GCM)។"
                : "Configure OAuth, SMTP email, GPU workers, and Cloudflare R2 directly from Admin (AES-256-GCM encrypted)."}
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
                {isKm ? "បន្ថែមសេវា" : "Add Service"}
              </button>
            )}
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex h-8.5 min-w-[112px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--vc-border)] bg-[var(--vc-card)] px-3 text-xs font-semibold text-[var(--vc-text)] hover:border-[var(--vc-border-hover)] hover:bg-[var(--vc-subcard)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[var(--vc-muted)] ${loading ? "animate-spin" : ""}`} />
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
            className="modal-panel admin-panel w-full max-w-2xl rounded-xl p-6 space-y-4 border-[var(--vc-border)] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--vc-border)] pb-3">
              <h2 className="min-w-0 flex-1 text-sm font-bold text-[var(--vc-text-strong)] flex items-center gap-2">
                <Plus className="h-4 w-4 text-[var(--vc-muted)]" />
                {customSlug
                  ? isKm ? `កែសម្រួល Service: ${customName}` : `Edit Service: ${customName}`
                  : isKm ? "បន្ថែមសេវាថ្មី" : "Add New Service"}
              </h2>
              <button
                type="button"
                onClick={() => setShowAddCustom(false)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)] transition hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-text-strong)]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[var(--vc-text)]">
                  {isKm ? "ឈ្មោះសេវា" : "Service Name"} *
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
                <label className="mb-1 block text-[11px] font-semibold text-[var(--vc-text)]">
                  {isKm ? "ប្រភេទ" : "Category"}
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
                <label className="mb-1 block text-[11px] font-semibold text-[var(--vc-text)]">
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
                <label className="mb-1 block text-[11px] font-semibold text-[var(--vc-text)]">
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
                <label className="mb-1 block text-[11px] font-semibold text-[var(--vc-text)]">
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
                <label className="mb-1 block text-[11px] font-semibold text-[var(--vc-text)]">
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
            <div className="flex items-center justify-between pt-2 border-t border-[var(--vc-border)]">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--vc-text)]">
                <input
                  type="checkbox"
                  checked={customEnabled}
                  onChange={(e) => setCustomEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#3B82F6]"
                />
                {customEnabled ? (isKm ? "បើកប្រើប្រាស់" : "Enabled") : isKm ? "ផ្អាក" : "Disabled"}
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddCustom(false)}
                  className="inline-flex h-9 min-w-[96px] items-center justify-center whitespace-nowrap rounded-lg border border-[var(--vc-border)] px-3 text-xs font-semibold text-[var(--vc-muted)] transition hover:bg-[var(--vc-subcard)] hover:text-[var(--vc-text-strong)]"
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={savingCustom}
                  className="btn-primary inline-flex h-9 min-w-[152px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-4 text-xs font-semibold disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingCustom ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុក" : "Save"}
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
                : key === "huggingface_hub"
                ? Boxes
                : key === "telegram_bot"
                ? Bot
                : key === "cloudflare_turnstile"
                ? ShieldAlert
                : key === "payment_gateway"
                ? CreditCard
                : KeyRound;
            const isEnvOnly = Boolean(item?.configured && item?.enabled && item?.source === "env");
            const isHealthyActive = Boolean(item?.configured && item?.enabled && item?.source !== "env");
            const dotClass = isHealthyActive
              ? "bg-emerald-500"
              : isEnvOnly
              ? "bg-amber-500"
              : "bg-rose-500";
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveTab(key);
                  setModalOpen(true);
                }}
                className="admin-panel group rounded-xl p-4 text-left transition hover:border-[var(--vc-border-hover)] hover:bg-[var(--vc-subcard)] flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]">
                      <CardIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--vc-text-strong)] truncate">{cardLabel}</div>
                      <div className="mt-0.5 text-[10px] font-semibold">
                        {!item?.configured ? (
                          <span className="text-rose-500">{isKm ? "មិនទាន់កំណត់" : "Not Configured"}</span>
                        ) : !item.enabled ? (
                          <span className="text-rose-500">{isKm ? "បានបិទ" : "Disabled"}</span>
                        ) : item.source === "env" ? (
                          <span className="text-amber-500">{isKm ? "បានកំណត់រួច" : "Configured"}</span>
                        ) : (
                          <span className="text-emerald-500">{isKm ? "បានកំណត់រួច" : "Configured"}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className={`mt-1 h-2 w-2 rounded-full shrink-0 ${dotClass}`} />
                </div>
                <p className="text-[11px] text-[var(--vc-muted)] line-clamp-2 leading-relaxed">
                  {isKm ? pMeta.descKm : pMeta.descEn}
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-[var(--vc-border)] text-[11px] font-semibold text-[var(--vc-muted)] group-hover:text-[var(--vc-text)] transition">
                  <span>{isKm ? "ចុចដើម្បីកំណត់" : "Configure"}</span>
                  <span>→</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Vault Security Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] px-4 py-2.5 text-[11px] text-[var(--vc-muted)]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--vc-muted)] shrink-0" />
            <span>
              {isKm
                ? `បានអ៊ិនគ្រីបសុវត្ថិភាព (AES-256-GCM) · បានកំណត់ ${configuredCount}/${PROVIDER_ORDER.length} សេវា`
                : `AES-256-GCM Encrypted · ${configuredCount}/${PROVIDER_ORDER.length} services configured`}
            </span>
          </div>
          <span className="text-[var(--vc-muted)]">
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
            <section className="admin-panel popover-enter relative w-full max-w-2xl max-h-[92vh] overflow-y-auto sm:overflow-visible rounded-xl p-5 space-y-3.5 shadow-2xl border border-white/[0.08] bg-[#0a0a0a]">
              <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)]">
                    {activeTab === "smtp_email" ? (
                      <Mail className="h-5 w-5" />
                    ) : activeTab === "cloudflare_r2" ? (
                      <Cloud className="h-5 w-5" />
                    ) : activeTab === "runpod_gpu" ? (
                      <Cpu className="h-5 w-5" />
                    ) : activeTab === "huggingface_hub" ? (
                      <Boxes className="h-5 w-5" />
                    ) : activeTab === "telegram_bot" ? (
                      <Bot className="h-5 w-5" />
                    ) : activeTab === "cloudflare_turnstile" ? (
                      <ShieldAlert className="h-5 w-5" />
                    ) : activeTab === "payment_gateway" ? (
                      <CreditCard className="h-5 w-5" />
                    ) : (
                      <KeyRound className="h-5 w-5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold text-[var(--vc-text-strong)]">
                        {activeTab === "runpod_gpu"
                          ? getGpuProviderShortLabel(publicDraft.provider || activeItem?.public?.provider)
                          : isKm
                          ? meta.titleKm
                          : meta.titleEn}
                      </h2>
                      <span
                        className={`rounded-md bg-[var(--vc-subcard)] px-2 py-0.5 text-[10px] font-semibold ${
                          !activeItem?.configured || !activeItem?.enabled
                            ? "text-rose-500"
                            : activeItem.source === "env"
                            ? "text-amber-500"
                            : "text-emerald-500"
                        }`}
                      >
                        {!activeItem?.configured
                          ? isKm ? "មិនទាន់កំណត់" : "Not Configured"
                          : !activeItem.enabled
                          ? isKm ? "បានបិទ" : "Disabled"
                          : isKm ? "បានកំណត់រួច" : "Configured"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--vc-muted)]">{isKm ? meta.descKm : meta.descEn}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {canEdit && (
                    <label className="inline-flex min-w-[108px] cursor-pointer items-center justify-end gap-2 whitespace-nowrap text-xs font-semibold text-[var(--vc-text)]">
                      <input
                        type="checkbox"
                        checked={enabledDraft}
                        onChange={(e) => setEnabledDraft(e.target.checked)}
                        className="h-4 w-4 accent-[#3B82F6]"
                      />
                      {enabledDraft ? (isKm ? "បើកប្រើប្រាស់" : "Enabled") : isKm ? "ផ្អាក" : "Disabled"}
                    </label>
                  )}
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    aria-label="Close"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] text-[var(--vc-muted)] transition hover:border-[var(--vc-border-hover)] hover:text-[var(--vc-text-strong)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* 1-Click Callback URL for OAuth providers */}
              {callbackUrl && (
                <div className="rounded-xl border border-[var(--vc-border)] bg-[var(--vc-card)] p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--vc-muted)]">
                      Authorized Redirect / Callback URL
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-[var(--vc-text)] truncate">{callbackUrl}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(callbackUrl);
                      setCopiedUrl(true);
                      setTimeout(() => setCopiedUrl(false), 1800);
                    }}
                    className="inline-flex h-7 min-w-[108px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--vc-border)] bg-[var(--vc-card)] px-2.5 text-[11px] font-semibold text-[var(--vc-text-strong)] transition hover:border-[var(--vc-border-hover)] hover:bg-[var(--vc-subcard)]"
                  >
                    {copiedUrl ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3 text-[var(--vc-muted)]" />}
                    {copiedUrl ? (isKm ? "បានចម្លង" : "Copied") : isKm ? "ចម្លង URL" : "Copy URL"}
                  </button>
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  {meta.fields.map((field) => {
                    const hint = field.secret ? activeItem?.secret_hints?.[field.key] : null;
                    return (
                      <div key={field.key} className={field.multiline ? "sm:col-span-2" : ""}>
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <label className="text-[11px] font-semibold text-[var(--vc-text)]">
                            {isKm ? field.labelKm : field.labelEn}
                          </label>
                          {field.secret && hint && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--vc-subcard)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--vc-muted)]">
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
                            options={field.options.map((o) => ({
                              ...o,
                              group: isKm && o.groupKm ? o.groupKm : o.group,
                            }))}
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

                {activeTab === "runpod_gpu" && gpuTestResult && (
                  <div
                    className={`rounded-lg border px-3 py-2.5 text-xs space-y-1.5 ${
                      gpuTestResult.healthy && gpuTestResult.ready
                        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-500"
                        : "border-rose-500/35 bg-rose-500/10 text-rose-500"
                    }`}
                  >
                    <div className="font-semibold">
                      {gpuTestResult.healthy && gpuTestResult.ready
                        ? isKm
                          ? "ការតភ្ជាប់ម៉ាស៊ីន GPU ដំណើរការល្អ"
                          : "GPU Worker connected and ready."
                        : isKm
                          ? "ការពិនិត្យម៉ាស៊ីន GPU បរាជ័យ"
                          : gpuTestResult.detail || "GPU Worker check failed."}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-[var(--vc-text)]">
                      <span>
                        {isKm ? "ស្ថានភាព៖" : "ready:"}{" "}
                        {isKm ? (gpuTestResult.ready ? "រួចរាល់" : "មិនទាន់រួចរាល់") : String(gpuTestResult.ready)}
                      </span>
                      {typeof gpuTestResult.cuda_available === "boolean" && (
                        <span>
                          CUDA: {isKm ? (gpuTestResult.cuda_available ? "សកម្ម" : "អសកម្ម") : String(gpuTestResult.cuda_available)}
                        </span>
                      )}
                      {gpuTestResult.gpu_name && (
                        <span>
                          GPU: {gpuTestResult.gpu_name}
                        </span>
                      )}
                      {gpuTestResult.models_loaded != null && (
                        <span>
                          {isKm ? "ម៉ូដែល៖" : "models_loaded:"}{" "}
                          {Array.isArray(gpuTestResult.models_loaded)
                            ? `${gpuTestResult.models_loaded.length}`
                            : typeof gpuTestResult.models_loaded === "object"
                            ? `${Object.keys(gpuTestResult.models_loaded as Record<string, unknown>).length}`
                            : String(gpuTestResult.models_loaded)}
                        </span>
                      )}
                      {typeof gpuTestResult.latency_ms === "number" && (
                        <span>
                          {isKm ? "ល្បឿន៖" : "latency:"} {gpuTestResult.latency_ms}ms
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--vc-border)] pt-4">
                  <div className="flex items-center gap-2 text-[11px] text-[var(--vc-muted)]">
                    <ShieldCheck className="h-4 w-4 text-[var(--vc-muted)] shrink-0" />
                    <span>{isKm ? "បានអ៊ិនគ្រីបសុវត្ថិភាព (AES-256-GCM)" : "AES-256-GCM Encrypted"}</span>
                  </div>

                  {canEdit ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {activeTab === "runpod_gpu" && (
                        <button
                          type="button"
                          disabled={testingGpu}
                          onClick={async () => {
                            setTestingGpu(true);
                            setGpuTestResult(null);
                            try {
                              const res = await apiFetch<{
                                healthy: boolean;
                                ready: boolean;
                                detail?: string;
                                latency_ms?: number | null;
                                cuda_available?: boolean | null;
                                gpu_name?: string | null;
                                models_loaded?: unknown;
                              }>("/admin/extended/integrations-vault/test-gpu", {
                                method: "POST",
                                body: JSON.stringify({
                                  worker_url: publicDraft.worker_url || "",
                                  shared_secret: secretDraft.shared_secret || "",
                                }),
                              });
                              setGpuTestResult(res);
                              pushToastRef.current(
                                res.healthy && res.ready
                                  ? isKm
                                    ? "ការតភ្ជាប់ម៉ាស៊ីន GPU ដំណើរការល្អ"
                                    : "GPU Worker connected and ready."
                                  : isKm
                                    ? "ការពិនិត្យម៉ាស៊ីន GPU បរាជ័យ"
                                    : res.detail || "GPU Worker check failed.",
                                res.healthy && res.ready ? "success" : "error"
                              );
                            } catch (err) {
                              pushToastRef.current(
                                isKm
                                  ? "មិនអាចពិនិត្យម៉ាស៊ីន GPU បានទេ"
                                  : err instanceof Error
                                    ? err.message
                                    : "Failed to test GPU Worker",
                                "error"
                              );
                            } finally {
                              setTestingGpu(false);
                            }
                          }}
                          className="inline-flex h-9 min-w-[180px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--vc-border)] bg-[var(--vc-subcard)] px-3 text-xs font-semibold text-[var(--vc-text)] transition hover:border-[var(--vc-border-hover)] hover:bg-[var(--vc-hover)] disabled:opacity-50"
                        >
                          <CheckCircle2 className={`h-3.5 w-3.5 ${testingGpu ? "animate-pulse" : ""}`} />
                          {testingGpu
                            ? isKm ? "កំពុងពិនិត្យ..." : "Testing..."
                            : isKm ? "ពិនិត្យស្ថានភាព" : "Test Connection"}
                        </button>
                      )}
                      {activeItem?.source === "dashboard" && (
                        <button
                          type="button"
                          disabled={clearing}
                          onClick={() => void handleClear()}
                          className="inline-flex h-9 min-w-[116px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--vc-border)] px-3 text-xs font-semibold text-rose-500 transition hover:bg-[var(--vc-subcard)] disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {clearing ? (isKm ? "កំពុងលុប..." : "Deleting...") : isKm ? "លុប" : "Delete"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setModalOpen(false)}
                        className="inline-flex h-9 min-w-[84px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-[var(--vc-border)] px-3.5 text-xs font-semibold text-[var(--vc-muted)] transition hover:bg-[var(--vc-subcard)] hover:text-[var(--vc-text-strong)]"
                      >
                        {isKm ? "បិទ" : "Close"}
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="btn-primary inline-flex h-9 min-w-[164px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-4 text-xs font-semibold disabled:opacity-50"
                      >
                        {saving ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        {saving ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុក" : "Save"}
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-rose-500">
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
            <div className="flex items-center justify-between border-b border-[var(--vc-border)] px-4 py-3">
              <h2 className="text-sm font-bold text-[var(--vc-text-strong)]">
                {isKm ? "សេវាបន្ថែម" : "Custom Added Services"} ({customItems.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-[var(--vc-border)] bg-[var(--vc-card)] text-[10px] font-semibold uppercase tracking-wider text-[var(--vc-muted)]">
                  <tr>
                    <th className="px-4 py-2.5">{isKm ? "ឈ្មោះសេវា" : "Service"}</th>
                    <th className="px-3 py-2.5">{isKm ? "ប្រភេទ" : "Category"}</th>
                    <th className="px-3 py-2.5">{isKm ? "តំណភ្ជាប់ / ID" : "Endpoint / ID"}</th>
                    <th className="px-3 py-2.5">{isKm ? "លេខកូដសម្ងាត់" : "Secret"}</th>
                    <th className="px-3 py-2.5">{isKm ? "ស្ថានភាព" : "Status"}</th>
                    <th className="px-4 py-2.5 text-right">{isKm ? "សកម្មភាព" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--vc-border)]">
                  {customItems.map((svc) => (
                    <tr key={svc.slug} className="transition hover:bg-[var(--vc-subcard)]">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[var(--vc-text-strong)]">{svc.name}</div>
                        {svc.notes && <div className="text-[10px] text-[var(--vc-muted)]">{svc.notes}</div>}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-md bg-[var(--vc-card)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--vc-text)]">
                          {svc.category}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 max-w-[220px] truncate font-mono text-[10px] text-[var(--vc-muted)]">
                        {svc.endpoint_url || svc.public_key || "—"}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[10px] text-[var(--vc-muted)]">
                        {svc.secret_hint || "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-md bg-[var(--vc-subcard)] px-1.5 py-0.5 text-[10px] font-semibold ${
                            svc.enabled ? "text-emerald-500" : "text-rose-500"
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
                              className="rounded-md border border-[var(--vc-border)] px-2 py-1 text-[10px] font-semibold text-[var(--vc-text)] hover:border-[var(--vc-border-hover)] hover:bg-[var(--vc-subcard)] hover:text-[var(--vc-text-strong)]"
                            >
                              {isKm ? "កែ" : "Edit"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteCustom(svc)}
                              className="rounded-md border border-[var(--vc-border)] px-2 py-1 text-[10px] font-semibold text-rose-500 hover:bg-[var(--vc-subcard)]"
                            >
                              {isKm ? "លុប" : "Delete"}
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-[var(--vc-muted)]">—</span>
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
