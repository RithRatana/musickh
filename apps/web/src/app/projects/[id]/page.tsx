"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { pushToast } = useToast();
  const { locale } = useI18n();
  const isKm = locale === "km";
  const [project, setProject] = useState<any>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);

  const loadProject = useCallback(async () => {
    try {
      const res = await apiFetch<any>(`/projects/${params.id}`);
      setProject(res);
      setName(res.name);
      setDescription(res.description || "");
    } catch {
      router.push("/dashboard");
    } finally {
      setLoading(false);
    }
  }, [params.id, router]);

  useEffect(() => {
    if (params.id) loadProject();
  }, [params.id, loadProject]);

  const saveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(`/projects/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name, description }),
      });
      pushToast(isKm ? "បានធ្វើបច្ចុប្បន្នភាពគម្រោង" : "Project updated", "success");
      loadProject();
    } catch (err: any) {
      pushToast(err.message || (isKm ? "ការធ្វើបច្ចុប្បន្នភាពបរាជ័យ" : "Update failed"), "error");
    }
  };

  const uploadCover = async (file: File) => {
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "image");
      const up = await apiFetch<{ id: string }>("/library/upload", { method: "POST", body: fd });
      await apiFetch(`/projects/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ cover_file_id: up.id }),
      });
      pushToast(isKm ? "បានធ្វើបច្ចុប្បន្នភាពរូបភាពគម្រប" : "Cover artwork updated", "success");
      loadProject();
    } catch (err: any) {
      pushToast(err.message || (isKm ? "ការផ្ទុករូបភាពគម្របបរាជ័យ" : "Cover upload failed"), "error");
    }
  };

  const deleteProject = async () => {
    try {
      await apiFetch(`/projects/${params.id}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបគម្រោង" : "Project deleted", "success");
      router.push("/projects");
    } catch (err: any) {
      pushToast(err.message || (isKm ? "ការលុបបរាជ័យ" : "Delete failed"), "error");
    }
  };

  return (
    <AppShell>
      {loading || !project ? (
        <div className="text-sm text-[var(--text-muted)]">
          {isKm ? "កំពុងផ្ទុកគម្រោង..." : "Loading project..."}
        </div>
      ) : (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <Link
                href="/projects"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[#B026FF] transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> {isKm ? "ត្រឡប់ទៅគម្រោង" : "Back to Projects"}
              </Link>
              <h1 className="text-2xl font-bold">{project.name}</h1>
            </div>
            <button
              type="button"
              onClick={deleteProject}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/10 text-[#FF2BD6] px-3.5 text-xs font-semibold hover:bg-[#FF2BD6]/20 transition"
            >
              <Trash2 className="h-3.5 w-3.5" /> {isKm ? "លុបគម្រោង" : "Delete Project"}
            </button>
          </div>

          <form onSubmit={saveProject} className="studio-panel rounded-xl p-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                {isKm ? "ឈ្មោះគម្រោង" : "Project Name"}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg studio-input px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                {isKm ? "ការពិពណ៌នា" : "Description"}
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg studio-input px-3.5 py-2.5 text-sm leading-relaxed"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                className="h-10 rounded-lg btn-primary font-semibold px-5 text-xs"
              >
                {isKm ? "រក្សាទុកព័ត៌មាន" : "Save Details"}
              </button>
              <label className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold cursor-pointer hover:border-[#B026FF]/40 transition">
                <ImagePlus className="h-4 w-4 text-[#B026FF]" />
                <span>
                  {project.cover_file_id
                    ? isKm
                      ? "ប្តូររូបភាពគម្រប"
                      : "Replace Cover Art"
                    : isKm
                      ? "ផ្ទុករូបភាពគម្រប"
                      : "Upload Cover Art"}
                </span>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && uploadCover(e.target.files[0])}
                />
              </label>
            </div>
          </form>

          <div className="studio-panel rounded-xl p-6">
            <h2 className="font-bold text-base mb-4">
              {isKm ? `បទចម្រៀងក្នុងគម្រោង (${project.songs?.length || 0})` : `Project Tracks (${project.songs?.length || 0})`}
            </h2>
            {!project.songs?.length ? (
              <p className="text-sm text-[var(--text-muted)]">
                {isKm ? "មិនទាន់មានបទចម្រៀងក្នុងគម្រោងនេះនៅឡើយទេ។" : "No tracks assigned to this project yet."}
              </p>
            ) : (
              <div className="space-y-2">
                {project.songs.map((s: any) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 px-4 py-3 text-sm"
                  >
                    <span className="font-medium truncate">{s.title}</span>
                    <span className="rounded-md bg-[var(--bg-panel)] border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-muted)] uppercase">
                      {s.source_type}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
