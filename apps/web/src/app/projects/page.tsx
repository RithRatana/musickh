"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FolderKanban, FolderPlus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

export default function ProjectsListPage() {
  const { pushToast } = useToast();
  const { t } = useI18n();
  const [projects, setProjects] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);

  const loadProjects = async () => {
    try {
      const res = await apiFetch<{ items: any[] }>("/projects");
      setProjects(res.items);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const createProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await apiFetch("/projects", {
        method: "POST",
        body: JSON.stringify({ name, description: description || undefined }),
      });
      setName("");
      setDescription("");
      pushToast(t("projects.createdToast"), "success");
      loadProjects();
    } catch (err: any) {
      pushToast(err.message || t("common.failed"), "error");
    }
  };

  const deleteProject = async (id: string) => {
    try {
      await apiFetch(`/projects/${id}`, { method: "DELETE" });
      pushToast(t("projects.deletedToast"), "success");
      loadProjects();
    } catch (err: any) {
      pushToast(err.message || t("common.failed"), "error");
    }
  };

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2.5 text-[#171717]">
            <span className="h-9 w-9 rounded-xl bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] inline-flex items-center justify-center">
              <FolderKanban className="h-5 w-5" />
            </span>
            <span>{t("projects.title")}</span>
          </h1>
          <p className="text-sm text-[#737373] mt-1">{t("projects.subtitle")}</p>
        </div>

        <form
          onSubmit={createProject}
          className="grid sm:grid-cols-4 gap-3 studio-panel rounded-xl p-4"
        >
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("projects.namePlaceholder")}
            className="sm:col-span-2 rounded-lg studio-input px-3.5 py-2 text-sm"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("projects.descPlaceholder")}
            className="rounded-lg studio-input px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg btn-primary font-semibold px-4 text-xs"
          >
            <FolderPlus className="h-4 w-4" /> {t("projects.createBtn")}
          </button>
        </form>

        {loading ? (
          <div className="text-sm text-[#737373]">{t("common.loading")}</div>
        ) : projects.length === 0 ? (
          <div className="studio-panel rounded-xl p-12 text-center text-sm text-[#737373]">
            {t("projects.empty")}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((p) => (
              <div
                key={p.id}
                className="card-hover studio-panel rounded-xl p-5 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-base text-[#171717] truncate">{p.name}</div>
                    <span className="rounded-lg bg-[#FAFAFA] border border-[#E5E7EB] px-2 py-0.5 text-[11px] font-semibold text-[#B026FF] tabular-nums shrink-0">
                      {p.song_count}
                    </span>
                  </div>
                  {p.description && (
                    <p className="text-xs text-[#737373] mt-2 line-clamp-2 leading-relaxed">
                      {p.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#E5E7EB]">
                  <Link
                    href={`/projects/${p.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#B026FF] hover:underline transition"
                  >
                    <span>{t("projects.open")}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => deleteProject(p.id)}
                    className="p-1.5 rounded-lg text-[#FF2BD6] hover:bg-[#FF2BD6]/14 transition"
                    aria-label={t("common.delete")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
