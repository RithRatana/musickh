"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, CheckCircle2, ExternalLink, FileText, HelpCircle, LifeBuoy, Send } from "lucide-react";
import { AppShell, type CurrentUser } from "@/components/AppShell";
import { StudioPageHeader } from "@/components/studio/StudioStateViews";
import { apiFetch } from "@/lib/api";
import { getAppDestination } from "@/lib/site-url";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";

export default function StudioSupportPage() {
  const { locale } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState("technical");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [publicUrls, setPublicUrls] = useState({
    help: "/help",
    docs: "/documentation",
    tutorials: "/tutorials",
    faq: "/faq",
  });

  useEffect(() => {
    setPublicUrls({
      help: getAppDestination("/help"),
      docs: getAppDestination("/documentation"),
      tutorials: getAppDestination("/tutorials"),
      faq: getAppDestination("/faq"),
    });
    apiFetch<CurrentUser>("/auth/me")
      .then((u) => {
        setName(u.display_name || "");
        setEmail(u.email || "");
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ticket_id: string }>("/support/contact", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          category,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      setTicketId(res.ticket_id);
      setSubject("");
      setMessage("");
      pushToast(
        isKm ? `បានផ្ញើសំណើជំនួយ (${res.ticket_id})` : `Support ticket logged (${res.ticket_id})`,
        "success"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit support request");
    } finally {
      setSubmitting(false);
    }
  };

  const quickLinks = [
    { href: publicUrls.help, labelEn: "Help Center", labelKm: "មជ្ឈមណ្ឌលជំនួយ", icon: HelpCircle },
    { href: publicUrls.docs, labelEn: "Documentation", labelKm: "ឯកសារណែនាំ", icon: FileText },
    { href: publicUrls.tutorials, labelEn: "Tutorials & Guides", labelKm: "មេរៀន និងការណែនាំ", icon: BookOpen },
    { href: publicUrls.faq, labelEn: "FAQ", labelKm: "សំណួរញឹកញាប់", icon: LifeBuoy },
  ];

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <StudioPageHeader
          eyebrow={isKm ? "ជំនួយស្ទូឌីយោ" : "STUDIO HELP & SUPPORT"}
          title={isKm ? "ជំនួយ និងការគាំទ្រ" : "Help & Support"}
          description={
            isKm
              ? "ចូលមើលឯកសារណែនាំ ឬផ្ញើសំណើជំនួយដែលត្រូវបានកត់ត្រាក្នុងប្រព័ន្ធ។"
              : "Access documentation and guides, or submit an audit-logged support request."
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {quickLinks.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.labelEn}
                href={item.href}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#2B2B36] bg-[#18181F] p-4 hover:border-[#EC168C]/50 transition"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 text-[#F472B6] shrink-0" />
                  <span className="text-xs font-semibold text-[#FAFAFA] truncate">
                    {isKm ? item.labelKm : item.labelEn}
                  </span>
                </span>
                <ExternalLink className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
              </a>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="rounded-xl border border-[#2B2B36] bg-[#18181F] p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[#FAFAFA]">
              {isKm ? "ផ្ញើសំណើជំនួយ" : "Submit a Support Request"}
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              {isKm
                ? "សំណើត្រូវបានកត់ត្រាជាមួយលេខ Ticket (SUP-...) តាមរយៈ /api/v1/support/contact។"
                : "Requests are persisted server-side with a ticket reference (SUP-...) via /api/v1/support/contact."}
            </p>
          </div>

          {ticketId && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/30 p-4 flex items-center gap-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>
                {isKm
                  ? `បានកត់ត្រាសំណើជំនួយរបស់អ្នកដោយជោគជ័យ៖ ${ticketId}`
                  : `Your support request has been logged under reference ${ticketId}.`}
              </span>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-xl border border-rose-500/35 bg-rose-950/30 p-3.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="sup-name" className="block text-xs font-medium text-[#D4D4D8]">
                {isKm ? "ឈ្មោះ *" : "Name *"}
              </label>
              <input
                id="sup-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#2B2B36] bg-[#111116] px-3.5 text-xs text-[#FAFAFA] focus:border-[#EC168C] focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="sup-email" className="block text-xs font-medium text-[#D4D4D8]">
                {isKm ? "អ៊ីមែល *" : "Email *"}
              </label>
              <input
                id="sup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#2B2B36] bg-[#111116] px-3.5 text-xs text-[#FAFAFA] focus:border-[#EC168C] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="sup-cat" className="block text-xs font-medium text-[#D4D4D8]">
                {isKm ? "ប្រភេទ" : "Category"}
              </label>
              <select
                id="sup-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#2B2B36] bg-[#111116] px-3 text-xs text-[#FAFAFA] focus:border-[#EC168C] focus:outline-none"
              >
                <option value="technical">{isKm ? "បច្ចេកទេស" : "Technical"}</option>
                <option value="credits">{isKm ? "ក្រេឌីត និងគណនី" : "Credits & Account"}</option>
                <option value="voice_rights">{isKm ? "សិទ្ធិសំឡេង និងសិទ្ធិអ្នកនិពន្ធ" : "Voice Rights & Copyright"}</option>
                <option value="general">{isKm ? "ទូទៅ" : "General"}</option>
              </select>
            </div>
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="sup-subject" className="block text-xs font-medium text-[#D4D4D8]">
                {isKm ? "ប្រធានបទ *" : "Subject *"}
              </label>
              <input
                id="sup-subject"
                type="text"
                required
                minLength={3}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={isKm ? "សង្ខេបបញ្ហារបស់អ្នក" : "Brief summary of your issue"}
                className="w-full h-10 rounded-xl border border-[#2B2B36] bg-[#111116] px-3.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#EC168C] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sup-msg" className="block text-xs font-medium text-[#D4D4D8]">
              {isKm ? "ព័ត៌មានលម្អិត *" : "Message *"}
            </label>
            <textarea
              id="sup-msg"
              rows={4}
              required
              minLength={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={isKm ? "បញ្ជាក់ Job ID ឬព័ត៌មានលម្អិតអំពីបញ្ហា..." : "Include Job ID or reproduction steps if applicable..."}
              className="w-full rounded-xl border border-[#2B2B36] bg-[#111116] p-3.5 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#EC168C] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-4 pt-2">
            <a href="mailto:support@rithratana.com" className="text-xs text-[#F472B6] hover:underline">
              support@rithratana.com
            </a>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#EC168C] hover:bg-[#D90B78] px-5 text-xs font-semibold text-white transition disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{submitting ? (isKm ? "កំពុងផ្ញើ..." : "Submitting...") : (isKm ? "ផ្ញើសំណើ" : "Submit Request")}</span>
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
