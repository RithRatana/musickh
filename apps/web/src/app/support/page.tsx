"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  HelpCircle,
  LifeBuoy,
  Send,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StudioSelect, type StudioSelectOption } from "@/components/StudioSelect";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

export default function SupportPage() {
  const { locale } = useI18n();
  const isKm = locale === "km";

  const [name, setName] = useState("Rith Ratana");
  const [email, setEmail] = useState("me@rithratana.com");
  const [category, setCategory] = useState("technical");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const categoryOptions = useMemo<StudioSelectOption[]>(
    () => [
      { value: "technical", label: isKm ? "បញ្ហាបច្ចេកទេស" : "Technical" },
      { value: "billing", label: isKm ? "ការទូទាត់ និង Credit" : "Billing & Credits" },
      { value: "audio", label: isKm ? "គុណភាពសំឡេង & AI" : "Audio & AI Quality" },
      { value: "account", label: isKm ? "គណនី និងសិទ្ធិប្រើប្រាស់" : "Account & Access" },
    ],
    [isKm]
  );

  const quickLinks = [
    {
      href: "/documentation",
      icon: HelpCircle,
      labelEn: "Help Center",
      labelKm: "មជ្ឈមណ្ឌលជំនួយ",
      descEn: "Get quick answers on accounts, credits, and studio basics.",
      descKm: "ស្វែងរកដំណោះស្រាយរហ័សអំពីគណនី ក្រេឌីត និងការប្រើប្រាស់ Studio។",
    },
    {
      href: "/documentation",
      icon: FileText,
      labelEn: "Documentation",
      labelKm: "ឯកសារណែនាំ",
      descEn: "Detailed guides for AI Music, Song Cover, and audio tools.",
      descKm: "ការណែនាំលម្អិតសម្រាប់ AI Music, AI Song Cover និងឧបករណ៍សំឡេង។",
    },
    {
      href: "/tutorials",
      icon: BookOpen,
      labelEn: "Tutorials & Guides",
      labelKm: "មេរៀន និងការណែនាំ",
      descEn: "Step-by-step workflows for vocal covers, stems, and mastering.",
      descKm: "មេរៀនជាជំហានៗសម្រាប់ Cover ចម្រៀង បំបែកភ្លេង និង Mastering។",
    },
    {
      href: "/faq",
      icon: LifeBuoy,
      labelEn: "FAQ",
      labelKm: "សំណួរញឹកញាប់",
      descEn: "Common questions about audio quality, formats, and billing.",
      descKm: "ចម្លើយសំណួរញឹកញាប់អំពីគុណភាពសំឡេង ទម្រង់ឯកសារ និងការទូទាត់។",
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setTicketId(null);
    try {
      const res = await apiFetch<{ ticket_id?: string; id?: string }>("/support/contact", {
        method: "POST",
        body: JSON.stringify({ name, email, category, subject, message }),
      });
      setTicketId(res.ticket_id || res.id || "SUP-SUBMITTED");
      setSubject("");
      setMessage("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : isKm ? "មិនអាចផ្ញើសំណើបានទេ" : "Failed to submit request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="w-full space-y-5">
        <div className="pb-3 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-semibold text-white flex items-center gap-2">
              <span className="h-6 w-6 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#C084FC] inline-flex items-center justify-center">
                <LifeBuoy className="h-3.5 w-3.5" />
              </span>
              <span>{isKm ? "ជំនួយ និងការគាំទ្រ" : "Help & Support"}</span>
            </h1>
            <p className="text-[11px] text-slate-400 mt-1">
              {isKm
                ? "ចូលមើលឯកសារណែនាំ ឬផ្ញើសំណើជំនួយដែលត្រូវបានកត់ត្រាក្នុងប្រព័ន្ធ"
                : "Access documentation and guides, or submit an audit-logged support request."}
            </p>
          </div>
        </div>

        {/* 2-Column Layout: Left 4 Quick Links | Right Support Form */}
        <div className="grid lg:grid-cols-[360px_1fr] xl:grid-cols-[400px_1fr] gap-6 items-start">
          <div className="space-y-3 lg:border-r lg:border-white/[0.06] lg:pr-6">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400 pb-0.5">
              {isKm ? "ឯកសារ និងជំនួយរហ័ស" : "Resources & Guides"}
            </div>
            {quickLinks.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.labelEn}
                  href={item.href}
                  className="group flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 min-h-[84px] hover:border-white/[0.18] hover:bg-white/[0.04] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="h-9 w-9 rounded-lg border border-white/[0.08] bg-[#9333EA]/12 text-[#C084FC] inline-flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs font-semibold text-white truncate">
                        {isKm ? item.labelKm : item.labelEn}
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-400">
                        {isKm ? item.descKm : item.descEn}
                      </p>
                    </div>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-500 group-hover:text-slate-300 shrink-0 mt-1 transition-colors" />
                </a>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 min-w-0">
          <div>
            <h2 className="text-xs font-semibold text-white">
              {isKm ? "ផ្ញើសំណើជំនួយ" : "Submit a Support Request"}
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isKm
                ? "សំណើត្រូវបានកត់ត្រាជាមួយលេខ Ticket (SUP-...)"
                : "Requests are persisted server-side with a ticket reference (SUP-...)"}
            </p>
          </div>

          {ticketId && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 flex items-center gap-2 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {isKm ? `បានផ្ញើសំណើជោគជ័យ · លេខ Ticket: ${ticketId}` : `Request submitted · Ticket: ${ticketId}`}
              </span>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">{isKm ? "ឈ្មោះ *" : "Name *"}</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-9 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 text-xs text-white hover:border-white/[0.16] focus:border-white/[0.26] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">{isKm ? "អ៊ីមែល *" : "Email *"}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-9 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 text-xs text-white hover:border-white/[0.16] focus:border-white/[0.26] focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-xs items-end">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">{isKm ? "ប្រភេទបញ្ហា" : "Category"}</label>
              <StudioSelect
                value={category}
                onChange={setCategory}
                options={categoryOptions}
                triggerClassName="!h-9 !py-0 text-xs"
                minMenuWidth={0}
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">{isKm ? "ប្រធានបទ *" : "Subject *"}</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={isKm ? "សង្ខេបបញ្ហារបស់អ្នក..." : "Brief summary of your issue"}
                className="w-full h-9 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 text-xs text-white placeholder:text-slate-500 hover:border-white/[0.16] focus:border-white/[0.26] focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isKm ? "សារលម្អិត *" : "Message *"}</label>
            <textarea
              required
              rows={8}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={isKm ? "សូមរៀបរាប់ពីបញ្ហា ឬលេខ Job ID..." : "Include Job ID or reproduction steps if applicable"}
              className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] p-3 text-xs text-white placeholder:text-slate-500 hover:border-white/[0.16] focus:border-white/[0.26] focus:outline-none transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#9333EA] hover:bg-[#A855F7] px-4 text-xs font-semibold text-white transition-all active:scale-[0.98] disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{submitting ? (isKm ? "កំពុងផ្ញើ..." : "Submitting...") : (isKm ? "ផ្ញើសំណើ" : "Submit Request")}</span>
          </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
