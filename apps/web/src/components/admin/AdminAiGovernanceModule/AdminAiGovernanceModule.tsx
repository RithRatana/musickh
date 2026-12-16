"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  FlaskConical,
  GitBranch,
  Lock,
  Plus,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminDataTable, type AdminColumn } from "@/components/admin/ui/AdminDataTable/AdminDataTable";
import { AdminKpiCard } from "@/components/admin/ui/AdminKpiCard/AdminKpiCard";
import { AdminModal } from "@/components/admin/ui/AdminModal/AdminModal";
import { AdminPageHeader } from "@/components/admin/ui/AdminPageHeader/AdminPageHeader";
import { AdminStatusBadge } from "@/components/admin/ui/AdminStatusBadge/AdminStatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { adminApiFetch, apiFetch } from "@/lib/api";
import styles from "./AdminAiGovernanceModule.module.css";

export type AdminAiGovernanceSection =
  | "overview"
  | "policies"
  | "evaluations"
  | "output-quality"
  | "monitoring"
  | "model-versions";

interface GovernanceOverview {
  totalPolicies: number;
  activePolicies: number;
  enforcedPolicies: number;
  totalEvaluations: number;
  passedEvaluations: number;
  averageEvaluationScore: number | null;
  totalQualityReviews: number;
  averageQualityScore: number | null;
  flaggedQualityCount: number;
  totalModelVersions: number;
  protectedHeritageModels: number;
}

interface PolicyRow {
  id: string;
  policyKey: string;
  title: string;
  category: string;
  enforcementMode: string;
  description: string;
  rulesJson: string;
  version: number;
  isActive: boolean;
  updatedAt: string;
}

interface EvaluationRow {
  id: string;
  evaluationKey: string;
  modelIdentifier: string;
  providerSlug: string;
  benchmarkSuite: string;
  score: number;
  passThreshold: number;
  status: string;
  sampleCount: number;
  notes: string;
  evaluatedAt: string;
}

interface OutputQualityRow {
  id: string;
  jobReference: string;
  modelIdentifier: string;
  providerSlug: string;
  qualityScore: number;
  khmerPronunciationScore: number | null;
  artifactSeverity: string;
  reviewStatus: string;
  reviewerNotes: string;
  createdAt: string;
}

interface ModelVersionRow {
  id: string;
  modelSlug: string;
  versionTag: string;
  providerSlug: string;
  lifecycleStage: string;
  isProtectedHeritage: boolean;
  changelog: string;
  updatedAt: string;
}

const SECTION_COPY: Record<AdminAiGovernanceSection, { km: string; en: string; descKm: string; descEn: string }> = {
  overview: {
    km: "ទិដ្ឋភាពទូទៅអភិបាលកិច្ច AI",
    en: "AI Governance Overview",
    descKm: "ស្ថានភាពអភិបាលកិច្ច AI គោលការណ៍ការពារ កំណែគំរូ និងការត្រួតពិនិត្យ Provider ផ្ទាល់។",
    descEn: "Live AI governance posture, policy enforcement, model versions, and upstream provider readiness.",
  },
  policies: {
    km: "គោលការណ៍ និងការការពារ AI",
    en: "AI Policies & Guardrails",
    descKm: "គ្រប់គ្រងគោលការណ៍សុវត្ថិភាព កម្មសិទ្ធិបញ្ញា និងការការពារសំឡេងមរតកខ្មែរ។",
    descEn: "Manage safety, copyright, Khmer heritage protection, and cost guardrail policies.",
  },
  evaluations: {
    km: "ការវាយតម្លៃគំរូ AI",
    en: "AI Evaluations",
    descKm: "កត់ត្រា និងតាមដានលទ្ធផលវាយតម្លៃគំរូ AI សម្រាប់ភាសាខ្មែរ និងគុណភាពសំឡេង។",
    descEn: "Record and track benchmark evaluations for Khmer vocals, lyrics alignment, and audio fidelity.",
  },
  "output-quality": {
    km: "តាមដានគុណភាពលទ្ធផល",
    en: "Output Quality Tracking",
    descKm: "ត្រួតពិនិត្យពិន្ទុគុណភាពលទ្ធផល ការបញ្ចេញសំឡេងខ្មែរ និងកំណត់ត្រាសំឡេងមានបញ្ហា។",
    descEn: "Audit generated output quality scores, Khmer pronunciation clarity, and flagged artifacts.",
  },
  monitoring: {
    km: "ការត្រួតពិនិត្យ AI និងការប្រើប្រាស់",
    en: "AI Monitoring & Usage",
    descKm: "តាមដានការប្រើប្រាស់ AI Provider, Agent Executions និងស្ថានភាព Music Engines ផ្ទាល់។",
    descEn: "Monitor live AI provider usage ledger, agent executions, and configured music engines.",
  },
  "model-versions": {
    km: "អភិបាលកិច្ចកំណែគំរូ AI",
    en: "Model-Version Governance",
    descKm: "គ្រប់គ្រងដំណាក់កាលកំណែគំរូ AI ដោយរក្សាសុវត្ថិភាពគំរូសិល្បករខ្មែរដ៏មានតម្លៃ។",
    descEn: "Govern model release stages while enforcing immutable locks on protected Khmer heritage singers.",
  },
};

export function AdminAiGovernanceModule({ section }: { section: AdminAiGovernanceSection }) {
  const { locale } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";
  const copy = SECTION_COPY[section];

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<GovernanceOverview | null>(null);
  const [policies, setPolicies] = useState<PolicyRow[]>([]);
  const [evaluations, setEvaluations] = useState<EvaluationRow[]>([]);
  const [qualityRows, setQualityRows] = useState<OutputQualityRow[]>([]);
  const [modelVersions, setModelVersions] = useState<ModelVersionRow[]>([]);

  // Live Python FastAPI upstream telemetry (graceful Not Configured / partial handling)
  const [providers, setProviders] = useState<any[]>([]);
  const [aiModels, setAiModels] = useState<any[]>([]);
  const [musicEngines, setMusicEngines] = useState<any[]>([]);
  const [usageLedger, setUsageLedger] = useState<any[]>([]);
  const [agentExecutions, setAgentExecutions] = useState<any[]>([]);
  const [voiceModels, setVoiceModels] = useState<any[]>([]);
  const [upstreamStatus, setUpstreamStatus] = useState<string>("checking");

  // Modal states
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [evalModalOpen, setEvalModalOpen] = useState(false);
  const [qualityModalOpen, setQualityModalOpen] = useState(false);
  const [versionModalOpen, setVersionModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Policy form
  const [policyKey, setPolicyKey] = useState("");
  const [policyTitle, setPolicyTitle] = useState("");
  const [policyCategory, setPolicyCategory] = useState("SAFETY");
  const [policyMode, setPolicyMode] = useState("ENFORCE");
  const [policyDesc, setPolicyDesc] = useState("");

  // Evaluation form
  const [evalKey, setEvalKey] = useState("");
  const [evalModel, setEvalModel] = useState("");
  const [evalProvider, setEvalProvider] = useState("");
  const [evalSuite, setEvalSuite] = useState("KHMER_VOCAL");
  const [evalScore, setEvalScore] = useState("0.88");
  const [evalThreshold, setEvalThreshold] = useState("0.80");
  const [evalSamples, setEvalSamples] = useState("25");
  const [evalNotes, setEvalNotes] = useState("");

  // Quality form
  const [jobRef, setJobRef] = useState("");
  const [qualityModel, setQualityModel] = useState("");
  const [qualityProvider, setQualityProvider] = useState("");
  const [qualityScore, setQualityScore] = useState("0.90");
  const [khmerPronScore, setKhmerPronScore] = useState("0.92");
  const [artifactSeverity, setArtifactSeverity] = useState("NONE");
  const [reviewStatus, setReviewStatus] = useState("APPROVED");
  const [reviewerNotes, setReviewerNotes] = useState("");

  // Model version form
  const [versionModelSlug, setVersionModelSlug] = useState("");
  const [versionTag, setVersionTag] = useState("");
  const [versionProvider, setVersionProvider] = useState("");
  const [versionStage, setVersionStage] = useState("CANARY");
  const [versionChangelog, setVersionChangelog] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, pol, ev, qual, mv] = await Promise.all([
        adminApiFetch<GovernanceOverview>("/admin/ai-governance/overview"),
        adminApiFetch<PolicyRow[]>("/admin/ai-governance/policies"),
        adminApiFetch<EvaluationRow[]>("/admin/ai-governance/evaluations"),
        adminApiFetch<OutputQualityRow[]>("/admin/ai-governance/output-quality"),
        adminApiFetch<ModelVersionRow[]>("/admin/ai-governance/model-versions"),
      ]);
      setOverview(ov);
      setPolicies(Array.isArray(pol) ? pol : []);
      setEvaluations(Array.isArray(ev) ? ev : []);
      setQualityRows(Array.isArray(qual) ? qual : []);
      setModelVersions(Array.isArray(mv) ? mv : []);

      // Fetch real Customer AI backend telemetry independently (non-blocking if offline)
      const [provRes, modRes, engRes, usageRes, voiceRes] = await Promise.allSettled([
        apiFetch<{ items?: any[] }>("/admin/ai/providers"),
        apiFetch<{ items?: any[] }>("/admin/ai/models"),
        apiFetch<{ items?: any[] }>("/admin/music-engines"),
        apiFetch<{ ledger?: any[]; agent_executions?: any[] }>("/admin/extended/ai-usage"),
        apiFetch<{ items?: any[] }>("/admin/voice-models"),
      ]);

      let anyLive = false;
      if (provRes.status === "fulfilled") {
        setProviders(provRes.value?.items || []);
        anyLive = true;
      }
      if (modRes.status === "fulfilled") {
        setAiModels(modRes.value?.items || []);
        anyLive = true;
      }
      if (engRes.status === "fulfilled") {
        setMusicEngines(engRes.value?.items || []);
        anyLive = true;
      }
      if (usageRes.status === "fulfilled") {
        setUsageLedger(usageRes.value?.ledger || []);
        setAgentExecutions(usageRes.value?.agent_executions || []);
        anyLive = true;
      }
      if (voiceRes.status === "fulfilled") {
        setVoiceModels(voiceRes.value?.items || []);
        anyLive = true;
      }
      setUpstreamStatus(anyLive ? "connected" : "unavailable");
    } catch (err: any) {
      setError(err?.message || (isKm ? "មិនអាចផ្ទុកទិន្នន័យអភិបាលកិច្ច AI បានទេ" : "Failed to load AI governance data."));
    } finally {
      setLoading(false);
    }
  }, [isKm]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminApiFetch("/admin/ai-governance/policies", {
        method: "POST",
        body: JSON.stringify({
          policyKey,
          title: policyTitle,
          category: policyCategory,
          enforcementMode: policyMode,
          description: policyDesc,
          isActive: true,
        }),
      });
      pushToast(isKm ? "បានរក្សាទុកគោលការណ៍ AI ដោយជោគជ័យ" : "AI policy saved.", "success");
      setPolicyModalOpen(false);
      setPolicyKey("");
      setPolicyTitle("");
      setPolicyDesc("");
      await loadData();
    } catch (err: any) {
      pushToast(err?.message || "Failed to save policy", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminApiFetch("/admin/ai-governance/evaluations", {
        method: "POST",
        body: JSON.stringify({
          evaluationKey: evalKey,
          modelIdentifier: evalModel,
          providerSlug: evalProvider,
          benchmarkSuite: evalSuite,
          score: Number(evalScore),
          passThreshold: Number(evalThreshold),
          sampleCount: Number(evalSamples),
          notes: evalNotes,
        }),
      });
      pushToast(isKm ? "បានកត់ត្រាការវាយតម្លៃ AI" : "AI evaluation recorded.", "success");
      setEvalModalOpen(false);
      setEvalKey("");
      setEvalModel("");
      setEvalProvider("");
      setEvalNotes("");
      await loadData();
    } catch (err: any) {
      pushToast(err?.message || "Failed to record evaluation", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordQuality = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminApiFetch("/admin/ai-governance/output-quality", {
        method: "POST",
        body: JSON.stringify({
          jobReference: jobRef,
          modelIdentifier: qualityModel,
          providerSlug: qualityProvider,
          qualityScore: Number(qualityScore),
          khmerPronunciationScore: khmerPronScore ? Number(khmerPronScore) : null,
          artifactSeverity,
          reviewStatus,
          reviewerNotes,
        }),
      });
      pushToast(isKm ? "បានកត់ត្រាការត្រួតពិនិត្យគុណភាព" : "Output quality review saved.", "success");
      setQualityModalOpen(false);
      setJobRef("");
      setQualityModel("");
      setQualityProvider("");
      setReviewerNotes("");
      await loadData();
    } catch (err: any) {
      pushToast(err?.message || "Failed to record output quality", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterModelVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminApiFetch("/admin/ai-governance/model-versions", {
        method: "POST",
        body: JSON.stringify({
          modelSlug: versionModelSlug,
          versionTag,
          providerSlug: versionProvider,
          lifecycleStage: versionStage,
          changelog: versionChangelog,
        }),
      });
      pushToast(isKm ? "បានចុះបញ្ជីកំណែគំរូ AI" : "Model version registered.", "success");
      setVersionModalOpen(false);
      setVersionModelSlug("");
      setVersionTag("");
      setVersionProvider("");
      setVersionChangelog("");
      await loadData();
    } catch (err: any) {
      pushToast(err?.message || "Failed to register model version", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStageUpdate = useCallback(
    async (row: ModelVersionRow, nextStage: string) => {
      try {
        await adminApiFetch(`/admin/ai-governance/model-versions/${row.id}/stage`, {
          method: "PATCH",
          body: JSON.stringify({ lifecycleStage: nextStage }),
        });
        pushToast(isKm ? `បានប្តូរដំណាក់កាលទៅ ${nextStage}` : `Stage updated to ${nextStage}.`, "success");
        await loadData();
      } catch (err: any) {
        pushToast(err?.message || "Stage update failed", "error");
      }
    },
    [isKm, loadData, pushToast]
  );

  const policyColumns = useMemo<AdminColumn<PolicyRow>[]>(
    () => [
      { key: "policyKey", header: isKm ? "លេខសម្គាល់" : "Policy Key", render: (r) => <code>{r.policyKey}</code> },
      { key: "title", header: isKm ? "ចំណងជើង" : "Title", render: (r) => r.title },
      { key: "category", header: isKm ? "ប្រភេទ" : "Category", render: (r) => <AdminStatusBadge tone="info" label={r.category} /> },
      {
        key: "enforcementMode",
        header: isKm ? "របៀបអនុវត្ត" : "Enforcement",
        render: (r) => (
          <AdminStatusBadge
            tone={r.enforcementMode === "ENFORCE" ? "success" : r.enforcementMode === "AUDIT" ? "warn" : "neutral"}
            label={r.enforcementMode}
          />
        ),
      },
      { key: "version", header: isKm ? "កំណែ" : "Ver.", render: (r) => `v${r.version}` },
    ],
    [isKm]
  );

  const evalColumns = useMemo<AdminColumn<EvaluationRow>[]>(
    () => [
      { key: "evaluationKey", header: isKm ? "កូដវាយតម្លៃ" : "Evaluation Key", render: (r) => <code>{r.evaluationKey}</code> },
      { key: "modelIdentifier", header: isKm ? "គំរូ AI" : "Model", render: (r) => r.modelIdentifier },
      { key: "benchmarkSuite", header: isKm ? "ប្រភេទតេស្ត" : "Suite", render: (r) => r.benchmarkSuite },
      {
        key: "score",
        header: isKm ? "ពិន្ទុ" : "Score",
        render: (r) => `${(r.score * 100).toFixed(1)}% / ${(r.passThreshold * 100).toFixed(0)}%`,
      },
      {
        key: "status",
        header: isKm ? "ស្ថានភាព" : "Status",
        render: (r) => (
          <AdminStatusBadge
            tone={r.status === "PASSED" ? "success" : r.status === "REVIEW_REQUIRED" ? "warn" : "error"}
            label={r.status}
          />
        ),
      },
    ],
    [isKm]
  );

  const qualityColumns = useMemo<AdminColumn<OutputQualityRow>[]>(
    () => [
      { key: "jobReference", header: isKm ? "ការងារ" : "Job Ref", render: (r) => <code>{r.jobReference}</code> },
      { key: "modelIdentifier", header: isKm ? "គំរូ AI" : "Model", render: (r) => r.modelIdentifier },
      {
        key: "qualityScore",
        header: isKm ? "គុណភាពរួម" : "Quality",
        render: (r) => `${(r.qualityScore * 100).toFixed(1)}%`,
      },
      {
        key: "khmerPronunciationScore",
        header: isKm ? "ការបញ្ចេញសំឡេងខ្មែរ" : "Khmer Clarity",
        render: (r) => (r.khmerPronunciationScore != null ? `${(r.khmerPronunciationScore * 100).toFixed(1)}%` : "—"),
      },
      { key: "artifactSeverity", header: isKm ? "កម្រិតបញ្ហា" : "Artifacts", render: (r) => r.artifactSeverity },
      {
        key: "reviewStatus",
        header: isKm ? "ស្ថានភាព" : "Review",
        render: (r) => (
          <AdminStatusBadge
            tone={r.reviewStatus === "APPROVED" ? "success" : r.reviewStatus === "FLAGGED" ? "warn" : "error"}
            label={r.reviewStatus}
          />
        ),
      },
    ],
    [isKm]
  );

  const versionColumns = useMemo<AdminColumn<ModelVersionRow>[]>(
    () => [
      { key: "modelSlug", header: isKm ? "គំរូ AI" : "Model Slug", render: (r) => <code>{r.modelSlug}</code> },
      { key: "versionTag", header: isKm ? "កំណែ" : "Version", render: (r) => r.versionTag },
      { key: "providerSlug", header: "Provider", render: (r) => r.providerSlug },
      {
        key: "lifecycleStage",
        header: isKm ? "ដំណាក់កាល" : "Stage",
        render: (r) => (
          <AdminStatusBadge
            tone={r.lifecycleStage === "PRODUCTION" ? "success" : r.lifecycleStage === "CANARY" ? "info" : "warn"}
            label={r.lifecycleStage}
          />
        ),
      },
      {
        key: "actions",
        header: isKm ? "សកម្មភាព" : "Governance",
        render: (r) =>
          r.isProtectedHeritage ? (
            <span className={styles.lockedBadge}>
              <Lock size={12} />
              {isKm ? "ការពារមរតកខ្មែរ" : "Protected Heritage"}
            </span>
          ) : (
            <div className={styles.actionRow}>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => handleStageUpdate(r, r.lifecycleStage === "PRODUCTION" ? "DEPRECATED" : "PRODUCTION")}
              >
                {r.lifecycleStage === "PRODUCTION"
                  ? isKm ? "បន្ទាបកំណែ" : "Deprecate"
                  : isKm ? "ដាក់ឱ្យប្រើ Production" : "Promote"}
              </button>
            </div>
          ),
      },
    ],
    [handleStageUpdate, isKm]
  );

  return (
    <AdminShell>
      <div className={styles.container}>
        <AdminPageHeader
          eyebrow={isKm ? "អភិបាលកិច្ច និងភាពវៃឆ្លាត AI" : "AI Governance & Intelligence"}
          title={isKm ? copy.km : copy.en}
          subtitle={isKm ? copy.descKm : copy.descEn}
          isKm={isKm}
          loading={loading}
          onRefresh={() => void loadData()}
          actions={
            <div className={styles.actionRow}>
              {section === "policies" && (
                <button type="button" className={styles.primaryBtn} onClick={() => setPolicyModalOpen(true)}>
                  <Plus size={15} />
                  {isKm ? "បន្ថែមគោលការណ៍" : "New Policy"}
                </button>
              )}
              {section === "evaluations" && (
                <button type="button" className={styles.primaryBtn} onClick={() => setEvalModalOpen(true)}>
                  <Plus size={15} />
                  {isKm ? "កត់ត្រាការវាយតម្លៃ" : "Record Evaluation"}
                </button>
              )}
              {section === "output-quality" && (
                <button type="button" className={styles.primaryBtn} onClick={() => setQualityModalOpen(true)}>
                  <Plus size={15} />
                  {isKm ? "កត់ត្រាគុណភាព" : "Log Quality Review"}
                </button>
              )}
              {section === "model-versions" && (
                <button type="button" className={styles.primaryBtn} onClick={() => setVersionModalOpen(true)}>
                  <Plus size={15} />
                  {isKm ? "ចុះបញ្ជីកំណែថ្មី" : "Register Version"}
                </button>
              )}
            </div>
          }
        />

        {error && <div className={styles.noticeBanner}>{error}</div>}

        <div className={styles.kpiGrid}>
          <AdminKpiCard
            label={isKm ? "គោលការណ៍សកម្ម" : "Active AI Policies"}
            value={overview ? `${overview.activePolicies} / ${overview.totalPolicies}` : "—"}
            sub={overview ? `${overview.enforcedPolicies} ENFORCE` : undefined}
            icon={Scale}
          />
          <AdminKpiCard
            label={isKm ? "ការវាយតម្លៃជាប់" : "Evaluations Passed"}
            value={overview ? `${overview.passedEvaluations} / ${overview.totalEvaluations}` : "—"}
            sub={
              overview?.averageEvaluationScore != null
                ? `${(overview.averageEvaluationScore * 100).toFixed(1)}% avg`
                : isKm ? "មិនទាន់មានទិន្នន័យ" : "No runs recorded"
            }
            icon={FlaskConical}
          />
          <AdminKpiCard
            label={isKm ? "គុណភាពលទ្ធផលមធ្យម" : "Avg Output Quality"}
            value={
              overview?.averageQualityScore != null ? `${(overview.averageQualityScore * 100).toFixed(1)}%` : "—"
            }
            sub={overview ? `${overview.flaggedQualityCount} ${isKm ? "ត្រូវបានដាក់ទង់" : "flagged"}` : undefined}
            icon={Sparkles}
          />
          <AdminKpiCard
            label={isKm ? "គំរូមរតកខ្មែរដែលការពារ" : "Protected Heritage Models"}
            value={overview ? String(overview.protectedHeritageModels) : "—"}
            sub={
              upstreamStatus === "connected"
                ? `${providers.length} providers · ${musicEngines.length} engines`
                : isKm ? "FastAPI Telemetry: មិនទាន់ភ្ជាប់" : "Customer AI Telemetry: Not Connected"
            }
            icon={ShieldCheck}
          />
        </div>

        {section === "overview" && (
          <div className={styles.splitGrid}>
            <section className={styles.panelCard}>
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>{isKm ? "គោលការណ៍ការពារ AI បច្ចុប្បន្ន" : "Active Governance Policies"}</h2>
                  <p className={styles.panelSubtitle}>
                    {isKm ? "ទិន្នន័យផ្ទាល់ពី Admin PostgreSQL" : "Backed by Admin PostgreSQL & immutable audit log"}
                  </p>
                </div>
              </div>
              <AdminDataTable columns={policyColumns} rows={policies} rowKey={(r) => r.id} isKm={isKm} emptyMessage={isKm ? "មិនមានគោលការណ៍" : "No policies."} />
            </section>

            <section className={styles.panelCard}>
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>{isKm ? "ការតភ្ជាប់ AI Providers & Engines ផ្ទាល់" : "Live AI Providers & Music Engines"}</h2>
                  <p className={styles.panelSubtitle}>
                    {upstreamStatus === "connected"
                      ? `${providers.length} AI providers, ${aiModels.length} AI models, ${musicEngines.length} music engines, ${voiceModels.length} voice models`
                      : isKm ? "សេវា Customer FastAPI មិនទាន់ភ្ជាប់ ឬ Not Configured" : "Customer FastAPI telemetry unavailable or Not Configured"}
                  </p>
                </div>
              </div>
              <AdminDataTable
                columns={[
                  { key: "name", header: isKm ? "ឈ្មោះ" : "Name", render: (r: any) => r.name || r.slug || "—" },
                  { key: "kind", header: isKm ? "ប្រភេទ" : "Type", render: (r: any) => r.provider_kind || r.engine_kind || "engine" },
                  {
                    key: "status",
                    header: isKm ? "ស្ថានភាព" : "Status",
                    render: (r: any) => (
                      <AdminStatusBadge
                        tone={r.is_enabled || r.is_active ? "success" : "warn"}
                        label={r.is_enabled || r.is_active ? "ACTIVE" : "DISABLED"}
                      />
                    ),
                  },
                ]}
                rows={[...providers, ...musicEngines]}
                rowKey={(r: any, idx: number) => String(r.id || r.slug || idx)}
                isKm={isKm}
                emptyMessage={isKm ? "មិនទាន់មាន AI Provider ឬ Engine ត្រូវបានកំណត់" : "No live AI providers or engines configured."}
              />
            </section>
          </div>
        )}

        {section === "policies" && (
          <section className={styles.panelCard}>
            <AdminDataTable columns={policyColumns} rows={policies} rowKey={(r) => r.id} isKm={isKm} emptyMessage={isKm ? "មិនមានគោលការណ៍" : "No policies found."} />
          </section>
        )}

        {section === "evaluations" && (
          <section className={styles.panelCard}>
            <AdminDataTable columns={evalColumns} rows={evaluations} rowKey={(r) => r.id} isKm={isKm} emptyMessage={isKm ? "មិនទាន់មានការវាយតម្លៃ" : "No AI evaluations recorded yet."} />
          </section>
        )}

        {section === "output-quality" && (
          <section className={styles.panelCard}>
            <AdminDataTable columns={qualityColumns} rows={qualityRows} rowKey={(r) => r.id} isKm={isKm} emptyMessage={isKm ? "មិនទាន់មានកំណត់ត្រាគុណភាព" : "No output quality reviews logged yet."} />
          </section>
        )}

        {section === "monitoring" && (
          <div className={styles.splitGrid}>
            <section className={styles.panelCard}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <Activity size={16} style={{ display: "inline", marginRight: 6 }} />
                  {isKm ? "បញ្ជីការប្រើប្រាស់ AI Provider" : "AI Provider Usage Ledger"}
                </h2>
              </div>
              <AdminDataTable
                columns={[
                  { key: "provider_slug", header: "Provider", render: (r: any) => <code>{r.provider_slug}</code> },
                  { key: "domain", header: "Domain", render: (r: any) => r.domain },
                  { key: "actual_usd", header: "USD", render: (r: any) => `$${Number(r.actual_usd || 0).toFixed(4)}` },
                  { key: "credits_charged", header: "Credits", render: (r: any) => String(r.credits_charged ?? 0) },
                  { key: "status", header: "Status", render: (r: any) => <AdminStatusBadge tone="info" label={String(r.status || "OK")} /> },
                ]}
                rows={usageLedger}
                rowKey={(r: any, idx: number) => String(r.id || idx)}
                isKm={isKm}
                emptyMessage={isKm ? "មិនទាន់មានកំណត់ត្រាប្រើប្រាស់" : "No AI usage ledger entries yet."}
              />
            </section>

            <section className={styles.panelCard}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>{isKm ? "ប្រតិបត្តិការ AI Agent ថ្មីៗ" : "Recent AI Agent Executions"}</h2>
              </div>
              <AdminDataTable
                columns={[
                  { key: "task_mode", header: "Task Mode", render: (r: any) => r.task_mode },
                  { key: "latency_ms", header: "Latency", render: (r: any) => `${r.latency_ms ?? 0} ms` },
                  { key: "estimated_cost_usd", header: "Est. Cost", render: (r: any) => `$${Number(r.estimated_cost_usd || 0).toFixed(4)}` },
                  { key: "status", header: "Status", render: (r: any) => <AdminStatusBadge tone={r.status === "completed" ? "success" : "warn"} label={String(r.status)} /> },
                ]}
                rows={agentExecutions}
                rowKey={(r: any, idx: number) => String(r.id || idx)}
                isKm={isKm}
                emptyMessage={isKm ? "មិនទាន់មានប្រតិបត្តិការ Agent" : "No agent executions recorded yet."}
              />
            </section>
          </div>
        )}

        {section === "model-versions" && (
          <section className={styles.panelCard}>
            <div className={styles.noticeBanner}>
              <GitBranch size={15} style={{ display: "inline", marginRight: 6 }} />
              {isKm
                ? "គំរូសំឡេងមរតកខ្មែរ (កែវ សារ៉ាត់, ប៉ែន រ៉ន, ស៊ីន ស៊ីសាមុត, អ៊ិន យ៉េង) ត្រូវបានចាក់សោការពារមិនឱ្យកែប្រែ ឬលុបឡើយ។"
                : "Protected Khmer heritage singer models (Keo Sarath, Pen Ran, Sinn Sisamouth, In Yeng) are permanently locked against mutation."}
            </div>
            <AdminDataTable columns={versionColumns} rows={modelVersions} rowKey={(r) => r.id} isKm={isKm} emptyMessage={isKm ? "មិនមានកំណែគំរូ" : "No model versions registered."} />
          </section>
        )}

        <AdminModal open={policyModalOpen} onClose={() => setPolicyModalOpen(false)} title={isKm ? "បង្កើត ឬកែប្រែគោលការណ៍ AI" : "Upsert AI Governance Policy"}>
          <form onSubmit={handleSavePolicy} className={styles.container}>
            <div className={styles.formGrid}>
              <div>
                <label className={styles.fieldLabel}>Policy Key</label>
                <input className={styles.fieldInput} value={policyKey} onChange={(e) => setPolicyKey(e.target.value)} placeholder="khmer-tempo-guard" required />
              </div>
              <div>
                <label className={styles.fieldLabel}>{isKm ? "ចំណងជើង" : "Title"}</label>
                <input className={styles.fieldInput} value={policyTitle} onChange={(e) => setPolicyTitle(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>{isKm ? "ប្រភេទ" : "Category"}</label>
                <select className={styles.fieldSelect} value={policyCategory} onChange={(e) => setPolicyCategory(e.target.value)}>
                  <option value="SAFETY">SAFETY</option>
                  <option value="COPYRIGHT">COPYRIGHT</option>
                  <option value="KHMER_HERITAGE">KHMER_HERITAGE</option>
                  <option value="PROVIDER_ROUTING">PROVIDER_ROUTING</option>
                  <option value="COST_GUARDRAIL">COST_GUARDRAIL</option>
                </select>
              </div>
              <div>
                <label className={styles.fieldLabel}>{isKm ? "របៀបអនុវត្ត" : "Enforcement Mode"}</label>
                <select className={styles.fieldSelect} value={policyMode} onChange={(e) => setPolicyMode(e.target.value)}>
                  <option value="ENFORCE">ENFORCE</option>
                  <option value="AUDIT">AUDIT</option>
                  <option value="DISABLED">DISABLED</option>
                </select>
              </div>
            </div>
            <div>
              <label className={styles.fieldLabel}>{isKm ? "ការពិពណ៌នា" : "Description"}</label>
              <textarea className={styles.fieldTextarea} rows={3} value={policyDesc} onChange={(e) => setPolicyDesc(e.target.value)} />
            </div>
            <div className={styles.actionRow}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setPolicyModalOpen(false)}>{isKm ? "បោះបង់" : "Cancel"}</button>
              <button type="submit" className={styles.primaryBtn} disabled={submitting}>{isKm ? "រក្សាទុក" : "Save Policy"}</button>
            </div>
          </form>
        </AdminModal>

        <AdminModal open={evalModalOpen} onClose={() => setEvalModalOpen(false)} title={isKm ? "កត់ត្រាការវាយតម្លៃ AI" : "Record AI Evaluation"}>
          <form onSubmit={handleRecordEvaluation} className={styles.container}>
            <div className={styles.formGrid}>
              <div>
                <label className={styles.fieldLabel}>Evaluation Key</label>
                <input className={styles.fieldInput} value={evalKey} onChange={(e) => setEvalKey(e.target.value)} placeholder="eval-khmer-2026-01" required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Model Identifier</label>
                <input className={styles.fieldInput} value={evalModel} onChange={(e) => setEvalModel(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Provider Slug</label>
                <input className={styles.fieldInput} value={evalProvider} onChange={(e) => setEvalProvider(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Benchmark Suite</label>
                <select className={styles.fieldSelect} value={evalSuite} onChange={(e) => setEvalSuite(e.target.value)}>
                  <option value="KHMER_VOCAL">KHMER_VOCAL</option>
                  <option value="LYRICS_ALIGNMENT">LYRICS_ALIGNMENT</option>
                  <option value="AUDIO_FIDELITY">AUDIO_FIDELITY</option>
                  <option value="SAFETY_REDTEAM">SAFETY_REDTEAM</option>
                </select>
              </div>
              <div>
                <label className={styles.fieldLabel}>Score (0.0 - 1.0)</label>
                <input className={styles.fieldInput} type="number" step="0.01" min="0" max="1" value={evalScore} onChange={(e) => setEvalScore(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Pass Threshold</label>
                <input className={styles.fieldInput} type="number" step="0.01" min="0" max="1" value={evalThreshold} onChange={(e) => setEvalThreshold(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Sample Count</label>
                <input className={styles.fieldInput} type="number" min="0" value={evalSamples} onChange={(e) => setEvalSamples(e.target.value)} required />
              </div>
            </div>
            <div>
              <label className={styles.fieldLabel}>Notes</label>
              <textarea className={styles.fieldTextarea} rows={2} value={evalNotes} onChange={(e) => setEvalNotes(e.target.value)} />
            </div>
            <div className={styles.actionRow}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setEvalModalOpen(false)}>{isKm ? "បោះបង់" : "Cancel"}</button>
              <button type="submit" className={styles.primaryBtn} disabled={submitting}>{isKm ? "កត់ត្រា" : "Record"}</button>
            </div>
          </form>
        </AdminModal>

        <AdminModal open={qualityModalOpen} onClose={() => setQualityModalOpen(false)} title={isKm ? "កត់ត្រាគុណភាពលទ្ធផល" : "Log Output Quality Review"}>
          <form onSubmit={handleRecordQuality} className={styles.container}>
            <div className={styles.formGrid}>
              <div>
                <label className={styles.fieldLabel}>Job Reference</label>
                <input className={styles.fieldInput} value={jobRef} onChange={(e) => setJobRef(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Model Identifier</label>
                <input className={styles.fieldInput} value={qualityModel} onChange={(e) => setQualityModel(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Provider Slug</label>
                <input className={styles.fieldInput} value={qualityProvider} onChange={(e) => setQualityProvider(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Quality Score (0.0 - 1.0)</label>
                <input className={styles.fieldInput} type="number" step="0.01" min="0" max="1" value={qualityScore} onChange={(e) => setQualityScore(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Khmer Clarity (0.0 - 1.0)</label>
                <input className={styles.fieldInput} type="number" step="0.01" min="0" max="1" value={khmerPronScore} onChange={(e) => setKhmerPronScore(e.target.value)} />
              </div>
              <div>
                <label className={styles.fieldLabel}>Artifact Severity</label>
                <select className={styles.fieldSelect} value={artifactSeverity} onChange={(e) => setArtifactSeverity(e.target.value)}>
                  <option value="NONE">NONE</option>
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                </select>
              </div>
              <div>
                <label className={styles.fieldLabel}>Review Status</label>
                <select className={styles.fieldSelect} value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value)}>
                  <option value="APPROVED">APPROVED</option>
                  <option value="FLAGGED">FLAGGED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>
            </div>
            <div>
              <label className={styles.fieldLabel}>Reviewer Notes</label>
              <textarea className={styles.fieldTextarea} rows={2} value={reviewerNotes} onChange={(e) => setReviewerNotes(e.target.value)} />
            </div>
            <div className={styles.actionRow}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setQualityModalOpen(false)}>{isKm ? "បោះបង់" : "Cancel"}</button>
              <button type="submit" className={styles.primaryBtn} disabled={submitting}>{isKm ? "រក្សាទុក" : "Save Review"}</button>
            </div>
          </form>
        </AdminModal>

        <AdminModal open={versionModalOpen} onClose={() => setVersionModalOpen(false)} title={isKm ? "ចុះបញ្ជីកំណែគំរូ AI" : "Register Model Version"}>
          <form onSubmit={handleRegisterModelVersion} className={styles.container}>
            <div className={styles.formGrid}>
              <div>
                <label className={styles.fieldLabel}>Model Slug</label>
                <input className={styles.fieldInput} value={versionModelSlug} onChange={(e) => setVersionModelSlug(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Version Tag</label>
                <input className={styles.fieldInput} value={versionTag} onChange={(e) => setVersionTag(e.target.value)} placeholder="v2.1.0" required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Provider Slug</label>
                <input className={styles.fieldInput} value={versionProvider} onChange={(e) => setVersionProvider(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Lifecycle Stage</label>
                <select className={styles.fieldSelect} value={versionStage} onChange={(e) => setVersionStage(e.target.value)}>
                  <option value="DRAFT">DRAFT</option>
                  <option value="CANARY">CANARY</option>
                  <option value="PRODUCTION">PRODUCTION</option>
                  <option value="DEPRECATED">DEPRECATED</option>
                  <option value="BLOCKED">BLOCKED</option>
                </select>
              </div>
            </div>
            <div>
              <label className={styles.fieldLabel}>Changelog</label>
              <textarea className={styles.fieldTextarea} rows={2} value={versionChangelog} onChange={(e) => setVersionChangelog(e.target.value)} />
            </div>
            <div className={styles.actionRow}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setVersionModalOpen(false)}>{isKm ? "បោះបង់" : "Cancel"}</button>
              <button type="submit" className={styles.primaryBtn} disabled={submitting}>{isKm ? "ចុះបញ្ជី" : "Register"}</button>
            </div>
          </form>
        </AdminModal>
      </div>
    </AdminShell>
  );
}
