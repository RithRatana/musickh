"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Cpu,
  FileCheck2,
  FlaskConical,
  Gauge,
  GitBranch,
  Lock,
  Plus,
  Sliders,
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
import styles from "./AdminAiModelRegistryModule.module.css";

export type AdminAiModelSection =
  | "list"
  | "register"
  | "versions"
  | "configuration"
  | "testing"
  | "performance"
  | "licensing";

interface ModelRow {
  id: string;
  modelSlug: string;
  displayName: string;
  providerSlug: string;
  modelType: string;
  runtimeTarget: string;
  status: string;
  isProtectedHeritage: boolean;
  description: string;
  updatedAt: string;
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

interface ConfigRow {
  id: string;
  modelSlug: string;
  temperature: number;
  maxTokens: number;
  maxDurationSec: number;
  concurrencyLimit: number;
  timeoutMs: number;
  fallbackModelSlug: string;
  updatedAt: string;
}

interface TestRunRow {
  id: string;
  testKey: string;
  modelSlug: string;
  versionTag: string;
  testType: string;
  latencyMs: number;
  successRate: number;
  passed: boolean;
  notes: string;
  testedAt: string;
}

interface PerformanceRow {
  modelSlug: string;
  testRuns: number;
  passedTests: number;
  avgLatencyMs: number | null;
  avgSuccessRate: number | null;
  avgEvaluationScore: number | null;
}

interface LicenseRow {
  id: string;
  modelSlug: string;
  licenseType: string;
  attributionRequired: boolean;
  commercialAllowed: boolean;
  usageRestrictions: string;
  expiresAt: string | null;
  updatedAt: string;
}

const SECTION_COPY: Record<AdminAiModelSection, { km: string; en: string; descKm: string; descEn: string }> = {
  list: {
    km: "បញ្ជីគំរូ AI",
    en: "Model List",
    descKm: "បញ្ជីគំរូ AI ផ្លូវការ និងគំរូសំឡេងមរតកខ្មែរដែលត្រូវបានការពារ។",
    descEn: "Catalog of registered AI models, runtime targets, and protected Khmer heritage models.",
  },
  register: {
    km: "ចុះបញ្ជីគំរូ AI",
    en: "Register Model",
    descKm: "ចុះបញ្ជីគំរូ AI ថ្មីចូលទៅក្នុងបញ្ជីគ្រប់គ្រង Admin ដោយមិនបង្ហាញ API Key។",
    descEn: "Register a new AI model into the Admin registry without exposing provider secrets.",
  },
  versions: {
    km: "កំណែគំរូ AI",
    en: "Model Versions",
    descKm: "គ្រប់គ្រងកំណែ និងដំណាក់កាលដាក់ឱ្យប្រើប្រាស់គំរូ AI (CANARY / PRODUCTION)។",
    descEn: "Manage model release versions and lifecycle stages across environments.",
  },
  configuration: {
    km: "កំណត់រចនាសម្ព័ន្ធគំរូ",
    en: "Model Configuration",
    descKm: "កំណត់ដែនកំណត់ Concurrency, Timeout, Max Tokens និង Fallback Model។",
    descEn: "Configure runtime concurrency, timeout thresholds, token caps, and fallback models.",
  },
  testing: {
    km: "ការធ្វើតេស្តគំរូ AI",
    en: "Model Testing",
    descKm: "កត់ត្រា និងពិនិត្យលទ្ធផលតេស្ត Latency, Khmer Vocal និងគុណភាពសំឡេង។",
    descEn: "Record and inspect latency, Khmer vocal pronunciation, and audio quality test runs.",
  },
  performance: {
    km: "ប្រសិទ្ធភាពគំរូ AI",
    en: "Model Performance",
    descKm: "វិភាគប្រសិទ្ធភាព Latency មធ្យម អត្រាជោគជ័យ និងពិន្ទុវាយតម្លៃពិតប្រាកដ។",
    descEn: "Analyze measured latency, success rates, and evaluation benchmarks per model.",
  },
  licensing: {
    km: "អាជ្ញាបណ្ណគំរូ AI",
    en: "Model Licensing",
    descKm: "គ្រប់គ្រងសិទ្ធិប្រើប្រាស់ពាណិជ្ជកម្ម ការផ្តល់កិត្តិយស និងការការពារមរតកខ្មែរ។",
    descEn: "Track commercial licensing rights, attribution requirements, and heritage protections.",
  },
};

export function AdminAiModelRegistryModule({ section }: { section: AdminAiModelSection }) {
  const { locale } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";
  const copy = SECTION_COPY[section];

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [models, setModels] = useState<ModelRow[]>([]);
  const [versions, setVersions] = useState<ModelVersionRow[]>([]);
  const [configs, setConfigs] = useState<ConfigRow[]>([]);
  const [tests, setTests] = useState<TestRunRow[]>([]);
  const [performance, setPerformance] = useState<PerformanceRow[]>([]);
  const [licenses, setLicenses] = useState<LicenseRow[]>([]);
  const [upstreamModels, setUpstreamModels] = useState<any[]>([]);
  const [upstreamEngines, setUpstreamEngines] = useState<any[]>([]);

  // Modals
  const [versionModalOpen, setVersionModalOpen] = useState(false);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [licenseModalOpen, setLicenseModalOpen] = useState(false);

  // Register Model state
  const [modelSlug, setModelSlug] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [providerSlug, setProviderSlug] = useState("");
  const [modelType, setModelType] = useState("MUSIC_GEN");
  const [runtimeTarget, setRuntimeTarget] = useState("CLOUD_API");
  const [modelStatus, setModelStatus] = useState("ACTIVE");
  const [modelDesc, setModelDesc] = useState("");

  // Version state
  const [verSlug, setVerSlug] = useState("");
  const [verTag, setVerTag] = useState("");
  const [verProvider, setVerProvider] = useState("");
  const [verStage, setVerStage] = useState("CANARY");
  const [verChangelog, setVerChangelog] = useState("");

  // Config state
  const [cfgSlug, setCfgSlug] = useState("");
  const [cfgTemp, setCfgTemp] = useState("0.7");
  const [cfgTokens, setCfgTokens] = useState("2048");
  const [cfgDuration, setCfgDuration] = useState("240");
  const [cfgConcurrency, setCfgConcurrency] = useState("4");
  const [cfgTimeout, setCfgTimeout] = useState("30000");
  const [cfgFallback, setCfgFallback] = useState("");

  // Test state
  const [testKey, setTestKey] = useState("");
  const [testModelSlug, setTestModelSlug] = useState("");
  const [testVersionTag, setTestVersionTag] = useState("v1.0");
  const [testType, setTestType] = useState("KHMER_VOCAL");
  const [testLatency, setTestLatency] = useState("1200");
  const [testSuccessRate, setTestSuccessRate] = useState("0.96");
  const [testPassed, setTestPassed] = useState(true);
  const [testNotes, setTestNotes] = useState("");

  // License state
  const [licSlug, setLicSlug] = useState("");
  const [licType, setLicType] = useState("COMMERCIAL_API");
  const [licAttribution, setLicAttribution] = useState(true);
  const [licCommercial, setLicCommercial] = useState(false);
  const [licRestrictions, setLicRestrictions] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, v, c, t, p, l] = await Promise.all([
        adminApiFetch<ModelRow[]>("/admin/ai-models"),
        adminApiFetch<ModelVersionRow[]>("/admin/ai-models/versions"),
        adminApiFetch<ConfigRow[]>("/admin/ai-models/configurations"),
        adminApiFetch<TestRunRow[]>("/admin/ai-models/tests"),
        adminApiFetch<PerformanceRow[]>("/admin/ai-models/performance"),
        adminApiFetch<LicenseRow[]>("/admin/ai-models/licenses"),
      ]);
      setModels(Array.isArray(m) ? m : []);
      setVersions(Array.isArray(v) ? v : []);
      setConfigs(Array.isArray(c) ? c : []);
      setTests(Array.isArray(t) ? t : []);
      setPerformance(Array.isArray(p) ? p : []);
      setLicenses(Array.isArray(l) ? l : []);

      const [upModels, upEngines] = await Promise.allSettled([
        apiFetch<{ items?: any[] }>("/admin/ai/models"),
        apiFetch<{ items?: any[] }>("/admin/music-engines"),
      ]);
      if (upModels.status === "fulfilled") setUpstreamModels(upModels.value?.items || []);
      if (upEngines.status === "fulfilled") setUpstreamEngines(upEngines.value?.items || []);
    } catch (err: any) {
      setError(err?.message || (isKm ? "មិនអាចផ្ទុកទិន្នន័យបញ្ជីគំរូ AI បានទេ" : "Failed to load AI model registry."));
    } finally {
      setLoading(false);
    }
  }, [isKm]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRegisterModel = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminApiFetch("/admin/ai-models", {
        method: "POST",
        body: JSON.stringify({
          modelSlug,
          displayName,
          providerSlug,
          modelType,
          runtimeTarget,
          status: modelStatus,
          description: modelDesc,
        }),
      });
      pushToast(isKm ? "បានចុះបញ្ជីគំរូ AI ដោយជោគជ័យ" : "AI model registered.", "success");
      setModelSlug("");
      setDisplayName("");
      setProviderSlug("");
      setModelDesc("");
      await loadData();
    } catch (err: any) {
      pushToast(err?.message || "Failed to register model", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminApiFetch("/admin/ai-governance/model-versions", {
        method: "POST",
        body: JSON.stringify({
          modelSlug: verSlug,
          versionTag: verTag,
          providerSlug: verProvider,
          lifecycleStage: verStage,
          changelog: verChangelog,
        }),
      });
      pushToast(isKm ? "បានរក្សាទុកកំណែគំរូ AI" : "Model version saved.", "success");
      setVersionModalOpen(false);
      setVerSlug("");
      setVerTag("");
      setVerProvider("");
      setVerChangelog("");
      await loadData();
    } catch (err: any) {
      pushToast(err?.message || "Failed to save version", "error");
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

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminApiFetch("/admin/ai-models/configurations", {
        method: "POST",
        body: JSON.stringify({
          modelSlug: cfgSlug,
          temperature: Number(cfgTemp),
          maxTokens: Number(cfgTokens),
          maxDurationSec: Number(cfgDuration),
          concurrencyLimit: Number(cfgConcurrency),
          timeoutMs: Number(cfgTimeout),
          fallbackModelSlug: cfgFallback,
        }),
      });
      pushToast(isKm ? "បានរក្សាទុកការកំណត់គំរូ" : "Model configuration saved.", "success");
      setConfigModalOpen(false);
      setCfgSlug("");
      setCfgFallback("");
      await loadData();
    } catch (err: any) {
      pushToast(err?.message || "Failed to save configuration", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminApiFetch("/admin/ai-models/tests", {
        method: "POST",
        body: JSON.stringify({
          testKey,
          modelSlug: testModelSlug,
          versionTag: testVersionTag,
          testType,
          latencyMs: Number(testLatency),
          successRate: Number(testSuccessRate),
          passed: testPassed,
          notes: testNotes,
        }),
      });
      pushToast(isKm ? "បានកត់ត្រាការធ្វើតេស្តគំរូ" : "Model test recorded.", "success");
      setTestModalOpen(false);
      setTestKey("");
      setTestModelSlug("");
      setTestNotes("");
      await loadData();
    } catch (err: any) {
      pushToast(err?.message || "Failed to record test", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminApiFetch("/admin/ai-models/licenses", {
        method: "POST",
        body: JSON.stringify({
          modelSlug: licSlug,
          licenseType: licType,
          attributionRequired: licAttribution,
          commercialAllowed: licCommercial,
          usageRestrictions: licRestrictions,
        }),
      });
      pushToast(isKm ? "បានរក្សាទុកអាជ្ញាបណ្ណគំរូ" : "Model license saved.", "success");
      setLicenseModalOpen(false);
      setLicSlug("");
      setLicRestrictions("");
      await loadData();
    } catch (err: any) {
      pushToast(err?.message || "Failed to save license", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const modelColumns = useMemo<AdminColumn<ModelRow>[]>(
    () => [
      { key: "modelSlug", header: isKm ? "លេខសម្គាល់" : "Model Slug", render: (r) => <code>{r.modelSlug}</code> },
      { key: "displayName", header: isKm ? "ឈ្មោះ" : "Display Name", render: (r) => r.displayName },
      { key: "providerSlug", header: "Provider", render: (r) => r.providerSlug },
      { key: "modelType", header: isKm ? "ប្រភេទ" : "Type", render: (r) => <AdminStatusBadge tone="info" label={r.modelType} /> },
      { key: "runtimeTarget", header: "Runtime", render: (r) => r.runtimeTarget },
      {
        key: "status",
        header: isKm ? "ស្ថានភាព" : "Status",
        render: (r) =>
          r.isProtectedHeritage ? (
            <span className={styles.lockedBadge}>
              <Lock size={12} />
              {isKm ? "ការពារមរតកខ្មែរ" : "Protected Heritage"}
            </span>
          ) : (
            <AdminStatusBadge
              tone={r.status === "ACTIVE" ? "success" : r.status === "STAGING" ? "warn" : "error"}
              label={r.status}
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
        header: isKm ? "សកម្មភាព" : "Action",
        render: (r) =>
          r.isProtectedHeritage ? (
            <span className={styles.lockedBadge}>
              <Lock size={12} />
              {isKm ? "ចាក់សោការពារ" : "Locked"}
            </span>
          ) : (
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => void handleStageUpdate(r, r.lifecycleStage === "PRODUCTION" ? "DEPRECATED" : "PRODUCTION")}
            >
              {r.lifecycleStage === "PRODUCTION"
                ? isKm ? "បន្ទាបកំណែ" : "Deprecate"
                : isKm ? "ដាក់ឱ្យប្រើ Production" : "Promote"}
            </button>
          ),
      },
    ],
    [handleStageUpdate, isKm]
  );

  const configColumns = useMemo<AdminColumn<ConfigRow>[]>(
    () => [
      { key: "modelSlug", header: "Model Slug", render: (r) => <code>{r.modelSlug}</code> },
      { key: "temperature", header: "Temp", render: (r) => String(r.temperature) },
      { key: "maxTokens", header: "Max Tokens", render: (r) => String(r.maxTokens) },
      { key: "concurrencyLimit", header: "Concurrency", render: (r) => String(r.concurrencyLimit) },
      { key: "timeoutMs", header: "Timeout (ms)", render: (r) => String(r.timeoutMs) },
      { key: "fallbackModelSlug", header: "Fallback", render: (r) => r.fallbackModelSlug || "—" },
    ],
    []
  );

  const testColumns = useMemo<AdminColumn<TestRunRow>[]>(
    () => [
      { key: "testKey", header: "Test Key", render: (r) => <code>{r.testKey}</code> },
      { key: "modelSlug", header: "Model", render: (r) => r.modelSlug },
      { key: "testType", header: "Type", render: (r) => r.testType },
      { key: "latencyMs", header: "Latency", render: (r) => `${r.latencyMs} ms` },
      { key: "successRate", header: "Success", render: (r) => `${(r.successRate * 100).toFixed(1)}%` },
      {
        key: "passed",
        header: "Result",
        render: (r) => <AdminStatusBadge tone={r.passed ? "success" : "error"} label={r.passed ? "PASSED" : "FAILED"} />,
      },
    ],
    []
  );

  const perfColumns = useMemo<AdminColumn<PerformanceRow>[]>(
    () => [
      { key: "modelSlug", header: "Model Slug", render: (r) => <code>{r.modelSlug}</code> },
      { key: "testRuns", header: "Test Runs", render: (r) => `${r.passedTests} / ${r.testRuns}` },
      {
        key: "avgLatencyMs",
        header: "Avg Latency",
        render: (r) => (r.avgLatencyMs != null ? `${Math.round(r.avgLatencyMs)} ms` : "—"),
      },
      {
        key: "avgSuccessRate",
        header: "Success Rate",
        render: (r) => (r.avgSuccessRate != null ? `${(r.avgSuccessRate * 100).toFixed(1)}%` : "—"),
      },
      {
        key: "avgEvaluationScore",
        header: "Eval Score",
        render: (r) => (r.avgEvaluationScore != null ? `${(r.avgEvaluationScore * 100).toFixed(1)}%` : "—"),
      },
    ],
    []
  );

  const licenseColumns = useMemo<AdminColumn<LicenseRow>[]>(
    () => [
      { key: "modelSlug", header: "Model Slug", render: (r) => <code>{r.modelSlug}</code> },
      { key: "licenseType", header: "License", render: (r) => <AdminStatusBadge tone="info" label={r.licenseType} /> },
      {
        key: "commercialAllowed",
        header: isKm ? "ពាណិជ្ជកម្ម" : "Commercial",
        render: (r) => (
          <AdminStatusBadge tone={r.commercialAllowed ? "success" : "warn"} label={r.commercialAllowed ? "ALLOWED" : "RESTRICTED"} />
        ),
      },
      {
        key: "attributionRequired",
        header: isKm ? "តម្រូវការដាក់ឈ្មោះ" : "Attribution",
        render: (r) => (r.attributionRequired ? (isKm ? "តម្រូវ" : "Required") : isKm ? "ទេ" : "Optional"),
      },
      { key: "usageRestrictions", header: isKm ? "លក្ខខណ្ឌ" : "Restrictions", render: (r) => r.usageRestrictions || "—" },
    ],
    [isKm]
  );

  return (
    <AdminShell>
      <div className={styles.container}>
        <AdminPageHeader
          eyebrow={isKm ? "គ្រប់គ្រងបញ្ជី AI Models" : "AI Model Registry"}
          title={isKm ? copy.km : copy.en}
          subtitle={isKm ? copy.descKm : copy.descEn}
          isKm={isKm}
          loading={loading}
          onRefresh={() => void loadData()}
          actions={
            <div className={styles.actionRow}>
              {section === "versions" && (
                <button type="button" className={styles.primaryBtn} onClick={() => setVersionModalOpen(true)}>
                  <Plus size={15} />
                  {isKm ? "បន្ថែមកំណែ" : "Add Version"}
                </button>
              )}
              {section === "configuration" && (
                <button type="button" className={styles.primaryBtn} onClick={() => setConfigModalOpen(true)}>
                  <Plus size={15} />
                  {isKm ? "កំណត់រចនាសម្ព័ន្ធ" : "Set Config"}
                </button>
              )}
              {section === "testing" && (
                <button type="button" className={styles.primaryBtn} onClick={() => setTestModalOpen(true)}>
                  <Plus size={15} />
                  {isKm ? "កត់ត្រាតេស្ត" : "Record Test"}
                </button>
              )}
              {section === "licensing" && (
                <button type="button" className={styles.primaryBtn} onClick={() => setLicenseModalOpen(true)}>
                  <Plus size={15} />
                  {isKm ? "កំណត់អាជ្ញាបណ្ណ" : "Set License"}
                </button>
              )}
            </div>
          }
        />

        {error && <div className={styles.noticeBanner}>{error}</div>}

        <div className={styles.kpiGrid}>
          <AdminKpiCard
            label={isKm ? "គំរូ AI ក្នុងបញ្ជី" : "Registered Models"}
            value={String(models.length)}
            sub={`${upstreamModels.length} LLM · ${upstreamEngines.length} engines`}
            icon={Cpu}
          />
          <AdminKpiCard
            label={isKm ? "កំណែគំរូសរុប" : "Tracked Versions"}
            value={String(versions.length)}
            sub={`${configs.length} ${isKm ? "ការកំណត់" : "configured"}`}
            icon={GitBranch}
          />
          <AdminKpiCard
            label={isKm ? "ការធ្វើតេស្តគំរូ" : "Recorded Tests"}
            value={String(tests.length)}
            sub={`${tests.filter((t) => t.passed).length} passed`}
            icon={FlaskConical}
          />
          <AdminKpiCard
            label={isKm ? "អាជ្ញាបណ្ណគំរូ" : "Verified Licenses"}
            value={String(licenses.length)}
            sub={`${models.filter((m) => m.isProtectedHeritage).length} heritage locked`}
            icon={FileCheck2}
          />
        </div>

        {section === "list" && (
          <section className={styles.panelCard}>
            <AdminDataTable
              columns={modelColumns}
              rows={models}
              rowKey={(r) => r.id}
              isKm={isKm}
              emptyMessage={isKm ? "មិនមានគំរូ AI ក្នុងបញ្ជីទេ" : "No models registered yet."}
            />
          </section>
        )}

        {section === "register" && (
          <form onSubmit={handleRegisterModel} className={styles.formCard}>
            <h2 className={styles.panelTitle}>{isKm ? "ចុះបញ្ជីគំរូ AI ថ្មី" : "Register AI Model"}</h2>
            <p className={styles.panelSubtitle}>
              {isKm
                ? "គំរូសំឡេងមរតកខ្មែរ (កែវ សារ៉ាត់, ប៉ែន រ៉ន, ស៊ីន ស៊ីសាមុត, អ៊ិន យ៉េង) ត្រូវបានការពារមិនឱ្យកែប្រែឡើយ។"
                : "Protected Khmer heritage singer models remain immutable; secrets and API keys are never stored here."}
            </p>
            <div className={styles.formGrid}>
              <div>
                <label className={styles.fieldLabel}>Model Slug</label>
                <input className={styles.fieldInput} value={modelSlug} onChange={(e) => setModelSlug(e.target.value)} placeholder="khmer-synth-v3" required />
              </div>
              <div>
                <label className={styles.fieldLabel}>{isKm ? "ឈ្មោះបង្ហាញ" : "Display Name"}</label>
                <input className={styles.fieldInput} value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Provider Slug</label>
                <input className={styles.fieldInput} value={providerSlug} onChange={(e) => setProviderSlug(e.target.value)} placeholder="musickh-core" required />
              </div>
              <div>
                <label className={styles.fieldLabel}>{isKm ? "ប្រភេទគំរូ" : "Model Type"}</label>
                <select className={styles.fieldSelect} value={modelType} onChange={(e) => setModelType(e.target.value)}>
                  <option value="MUSIC_GEN">MUSIC_GEN</option>
                  <option value="VOCAL_CLONE">VOCAL_CLONE</option>
                  <option value="STEM_SEPARATION">STEM_SEPARATION</option>
                  <option value="LLM_ASSISTANT">LLM_ASSISTANT</option>
                  <option value="AUDIO_MASTERING">AUDIO_MASTERING</option>
                </select>
              </div>
              <div>
                <label className={styles.fieldLabel}>Runtime Target</label>
                <select className={styles.fieldSelect} value={runtimeTarget} onChange={(e) => setRuntimeTarget(e.target.value)}>
                  <option value="CLOUD_API">CLOUD_API</option>
                  <option value="GPU_WORKER">GPU_WORKER</option>
                  <option value="HYBRID">HYBRID</option>
                </select>
              </div>
              <div>
                <label className={styles.fieldLabel}>{isKm ? "ស្ថានភាព" : "Status"}</label>
                <select className={styles.fieldSelect} value={modelStatus} onChange={(e) => setModelStatus(e.target.value)}>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="STAGING">STAGING</option>
                  <option value="DEPRECATED">DEPRECATED</option>
                  <option value="BLOCKED">BLOCKED</option>
                </select>
              </div>
            </div>
            <div>
              <label className={styles.fieldLabel}>{isKm ? "ការពិពណ៌នា" : "Description"}</label>
              <textarea className={styles.fieldTextarea} rows={3} value={modelDesc} onChange={(e) => setModelDesc(e.target.value)} />
            </div>
            <div className={styles.actionRow}>
              <button type="submit" className={styles.primaryBtn} disabled={submitting}>
                <Plus size={15} />
                {isKm ? "ចុះបញ្ជីគំរូ" : "Register Model"}
              </button>
            </div>
          </form>
        )}

        {section === "versions" && (
          <section className={styles.panelCard}>
            <AdminDataTable columns={versionColumns} rows={versions} rowKey={(r) => r.id} isKm={isKm} emptyMessage={isKm ? "មិនមានកំណែគំរូ" : "No model versions registered."} />
          </section>
        )}

        {section === "configuration" && (
          <section className={styles.panelCard}>
            <div className={styles.panelSubtitle}>
              <Sliders size={14} style={{ display: "inline", marginRight: 6 }} />
              {isKm ? "ការកំណត់ Runtime សម្រាប់គំរូ AI នីមួយៗ" : "Runtime concurrency, timeout, and fallback configuration per model."}
            </div>
            <AdminDataTable columns={configColumns} rows={configs} rowKey={(r) => r.id} isKm={isKm} emptyMessage={isKm ? "មិនទាន់មានការកំណត់រចនាសម្ព័ន្ធ" : "No model configurations saved yet."} />
          </section>
        )}

        {section === "testing" && (
          <section className={styles.panelCard}>
            <AdminDataTable columns={testColumns} rows={tests} rowKey={(r) => r.id} isKm={isKm} emptyMessage={isKm ? "មិនទាន់មានការធ្វើតេស្ត" : "No model tests recorded yet."} />
          </section>
        )}

        {section === "performance" && (
          <section className={styles.panelCard}>
            <div className={styles.panelSubtitle}>
              <Gauge size={14} style={{ display: "inline", marginRight: 6 }} />
              {isKm ? "ទិន្នន័យគណនាផ្ទាល់ពីលទ្ធផលតេស្ត និងការវាយតម្លៃ" : "Aggregated from recorded model tests and AI governance evaluations."}
            </div>
            <AdminDataTable columns={perfColumns} rows={performance} rowKey={(r) => r.modelSlug} isKm={isKm} emptyMessage={isKm ? "មិនទាន់មានទិន្នន័យប្រសិទ្ធភាព" : "No performance telemetry available yet."} />
          </section>
        )}

        {section === "licensing" && (
          <section className={styles.panelCard}>
            <AdminDataTable columns={licenseColumns} rows={licenses} rowKey={(r) => r.id} isKm={isKm} emptyMessage={isKm ? "មិនមានទិន្នន័យអាជ្ញាបណ្ណ" : "No model licenses recorded yet."} />
          </section>
        )}

        <AdminModal open={versionModalOpen} onClose={() => setVersionModalOpen(false)} title={isKm ? "បន្ថែមកំណែគំរូ AI" : "Register Model Version"}>
          <form onSubmit={handleRegisterVersion} className={styles.container}>
            <div className={styles.formGrid}>
              <div>
                <label className={styles.fieldLabel}>Model Slug</label>
                <input className={styles.fieldInput} value={verSlug} onChange={(e) => setVerSlug(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Version Tag</label>
                <input className={styles.fieldInput} value={verTag} onChange={(e) => setVerTag(e.target.value)} placeholder="v1.2.0" required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Provider Slug</label>
                <input className={styles.fieldInput} value={verProvider} onChange={(e) => setVerProvider(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Stage</label>
                <select className={styles.fieldSelect} value={verStage} onChange={(e) => setVerStage(e.target.value)}>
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
              <textarea className={styles.fieldTextarea} rows={2} value={verChangelog} onChange={(e) => setVerChangelog(e.target.value)} />
            </div>
            <div className={styles.actionRow}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setVersionModalOpen(false)}>{isKm ? "បោះបង់" : "Cancel"}</button>
              <button type="submit" className={styles.primaryBtn} disabled={submitting}>{isKm ? "រក្សាទុក" : "Save"}</button>
            </div>
          </form>
        </AdminModal>

        <AdminModal open={configModalOpen} onClose={() => setConfigModalOpen(false)} title={isKm ? "កំណត់រចនាសម្ព័ន្ធគំរូ" : "Upsert Model Configuration"}>
          <form onSubmit={handleSaveConfig} className={styles.container}>
            <div className={styles.formGrid}>
              <div>
                <label className={styles.fieldLabel}>Model Slug</label>
                <input className={styles.fieldInput} value={cfgSlug} onChange={(e) => setCfgSlug(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Temperature</label>
                <input className={styles.fieldInput} type="number" step="0.05" min="0" max="2" value={cfgTemp} onChange={(e) => setCfgTemp(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Max Tokens</label>
                <input className={styles.fieldInput} type="number" min="1" value={cfgTokens} onChange={(e) => setCfgTokens(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Max Duration (sec)</label>
                <input className={styles.fieldInput} type="number" min="1" value={cfgDuration} onChange={(e) => setCfgDuration(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Concurrency Limit</label>
                <input className={styles.fieldInput} type="number" min="1" value={cfgConcurrency} onChange={(e) => setCfgConcurrency(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Timeout (ms)</label>
                <input className={styles.fieldInput} type="number" min="500" value={cfgTimeout} onChange={(e) => setCfgTimeout(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Fallback Model Slug</label>
                <input className={styles.fieldInput} value={cfgFallback} onChange={(e) => setCfgFallback(e.target.value)} />
              </div>
            </div>
            <div className={styles.actionRow}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setConfigModalOpen(false)}>{isKm ? "បោះបង់" : "Cancel"}</button>
              <button type="submit" className={styles.primaryBtn} disabled={submitting}>{isKm ? "រក្សាទុក" : "Save Config"}</button>
            </div>
          </form>
        </AdminModal>

        <AdminModal open={testModalOpen} onClose={() => setTestModalOpen(false)} title={isKm ? "កត់ត្រាការធ្វើតេស្តគំរូ" : "Record Model Test Run"}>
          <form onSubmit={handleRecordTest} className={styles.container}>
            <div className={styles.formGrid}>
              <div>
                <label className={styles.fieldLabel}>Test Key</label>
                <input className={styles.fieldInput} value={testKey} onChange={(e) => setTestKey(e.target.value)} placeholder="test-2026-01" required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Model Slug</label>
                <input className={styles.fieldInput} value={testModelSlug} onChange={(e) => setTestModelSlug(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Version Tag</label>
                <input className={styles.fieldInput} value={testVersionTag} onChange={(e) => setTestVersionTag(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Test Type</label>
                <select className={styles.fieldSelect} value={testType} onChange={(e) => setTestType(e.target.value)}>
                  <option value="KHMER_VOCAL">KHMER_VOCAL</option>
                  <option value="LATENCY">LATENCY</option>
                  <option value="AUDIO_QUALITY">AUDIO_QUALITY</option>
                  <option value="SAFETY">SAFETY</option>
                </select>
              </div>
              <div>
                <label className={styles.fieldLabel}>Latency (ms)</label>
                <input className={styles.fieldInput} type="number" min="0" value={testLatency} onChange={(e) => setTestLatency(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>Success Rate (0-1)</label>
                <input className={styles.fieldInput} type="number" step="0.01" min="0" max="1" value={testSuccessRate} onChange={(e) => setTestSuccessRate(e.target.value)} required />
              </div>
            </div>
            <label className={styles.checkboxRow}>
              <input type="checkbox" checked={testPassed} onChange={(e) => setTestPassed(e.target.checked)} />
              <span>{isKm ? "តេស្តជាប់ស្តង់ដារ" : "Passed verification threshold"}</span>
            </label>
            <div>
              <label className={styles.fieldLabel}>Notes</label>
              <textarea className={styles.fieldTextarea} rows={2} value={testNotes} onChange={(e) => setTestNotes(e.target.value)} />
            </div>
            <div className={styles.actionRow}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setTestModalOpen(false)}>{isKm ? "បោះបង់" : "Cancel"}</button>
              <button type="submit" className={styles.primaryBtn} disabled={submitting}>{isKm ? "កត់ត្រា" : "Record Test"}</button>
            </div>
          </form>
        </AdminModal>

        <AdminModal open={licenseModalOpen} onClose={() => setLicenseModalOpen(false)} title={isKm ? "កំណត់អាជ្ញាបណ្ណគំរូ AI" : "Upsert Model License"}>
          <form onSubmit={handleSaveLicense} className={styles.container}>
            <div className={styles.formGrid}>
              <div>
                <label className={styles.fieldLabel}>Model Slug</label>
                <input className={styles.fieldInput} value={licSlug} onChange={(e) => setLicSlug(e.target.value)} required />
              </div>
              <div>
                <label className={styles.fieldLabel}>License Type</label>
                <select className={styles.fieldSelect} value={licType} onChange={(e) => setLicType(e.target.value)}>
                  <option value="COMMERCIAL_API">COMMERCIAL_API</option>
                  <option value="PROPRIETARY">PROPRIETARY</option>
                  <option value="OPEN_WEIGHTS">OPEN_WEIGHTS</option>
                  <option value="HERITAGE_PROTECTED">HERITAGE_PROTECTED</option>
                </select>
              </div>
            </div>
            <label className={styles.checkboxRow}>
              <input type="checkbox" checked={licAttribution} onChange={(e) => setLicAttribution(e.target.checked)} />
              <span>{isKm ? "តម្រូវឱ្យដាក់ឈ្មោះម្ចាស់សិទ្ធិ" : "Attribution required"}</span>
            </label>
            <label className={styles.checkboxRow}>
              <input type="checkbox" checked={licCommercial} onChange={(e) => setLicCommercial(e.target.checked)} />
              <span>{isKm ? "អនុញ្ញាតឱ្យប្រើប្រាស់ពាណិជ្ជកម្ម" : "Commercial use allowed"}</span>
            </label>
            <div>
              <label className={styles.fieldLabel}>Usage Restrictions</label>
              <textarea className={styles.fieldTextarea} rows={2} value={licRestrictions} onChange={(e) => setLicRestrictions(e.target.value)} />
            </div>
            <div className={styles.actionRow}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setLicenseModalOpen(false)}>{isKm ? "បោះបង់" : "Cancel"}</button>
              <button type="submit" className={styles.primaryBtn} disabled={submitting}>{isKm ? "រក្សាទុក" : "Save License"}</button>
            </div>
          </form>
        </AdminModal>
      </div>
    </AdminShell>
  );
}
