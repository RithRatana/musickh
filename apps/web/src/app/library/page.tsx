"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Disc3,
  Folder,
  FolderPlus,
  Heart,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StudioSelect, type StudioSelectOption } from "@/components/StudioSelect";
import { usePlayer } from "@/components/AudioPlayer";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

type LibraryTab = "songs" | "projects" | "history" | "trash";
type SortMode = "newest" | "oldest" | "title" | "duration";

function fmtDuration(sec?: number): string {
  if (!sec || !Number.isFinite(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function ProjectLibraryPage() {
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const { pushToast } = useToast();
  const { locale, t } = useI18n();
  const isKm = locale === "km";

  const [tab, setTab] = useState<LibraryTab>("songs");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "favorites">("all");
  const [sortMode, setSortMode] = useState<SortMode>("newest");

  // Data states
  const [songs, setSongs] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [historyJobs, setHistoryJobs] = useState<any[]>([]);
  const [trashSongs, setTrashSongs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Create Project inline bar
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [newProjName, setNewProjName] = useState("");
  const [newProjDesc, setNewProjDesc] = useState("");
  const [creatingProj, setCreatingProj] = useState(false);

  // Edit Song modal
  const [editingSong, setEditingSong] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editGenre, setEditGenre] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);

  // Edit Project modal
  const [editingProj, setEditingProj] = useState<any | null>(null);
  const [editProjName, setEditProjName] = useState("");
  const [editProjDesc, setEditProjDesc] = useState("");
  const [savingProj, setSavingProj] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("filter") === "favorites") setFilterMode("favorites");
    const qTab = params.get("tab") as LibraryTab | null;
    if (qTab && ["songs", "projects", "history", "trash"].includes(qTab)) {
      setTab(qTab);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoadError(null);
    setLoading(true);
    try {
      const [songsRes, projRes, histRes, trashRes] = await Promise.allSettled([
        apiFetch<{ items: any[] }>("/library/songs"),
        apiFetch<{ items: any[] }>("/projects"),
        apiFetch<{ items: any[] }>("/jobs/history?limit=50"),
        apiFetch<{ items: any[] }>("/library/trash"),
      ]);
      if (songsRes.status === "fulfilled") setSongs(songsRes.value.items || []);
      else setLoadError(isKm ? "មិនអាចផ្ទុកបទចម្រៀងបានទេ" : "Failed to load songs.");

      if (projRes.status === "fulfilled") setProjects(projRes.value.items || []);
      if (histRes.status === "fulfilled") setHistoryJobs(histRes.value.items || []);
      if (trashRes.status === "fulfilled") setTrashSongs(trashRes.value.items || []);
    } finally {
      setLoading(false);
    }
  }, [isKm]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Song actions
  const toggleFavorite = async (song: any) => {
    try {
      await apiFetch(`/library/songs/${song.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_favorite: !song.is_favorite }),
      });
      void loadAll();
    } catch (err: any) {
      pushToast(err.message || "Update failed", "error");
    }
  };

  const deleteSong = async (id: string) => {
    try {
      await apiFetch(`/library/songs/${id}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបបទចម្រៀង" : "Track moved to Trash", "success");
      void loadAll();
    } catch (err: any) {
      pushToast(err.message || "Delete failed", "error");
    }
  };

  const saveSongMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSong || !editTitle.trim()) return;
    setSavingMeta(true);
    try {
      await apiFetch(`/library/songs/${editingSong.id}`, {
        method: "PATCH",
        body: JSON.stringify({ title: editTitle.trim(), genre: editGenre.trim() }),
      });
      pushToast(isKm ? "បានកែប្រែព័ត៌មានបទ" : "Song updated", "success");
      setEditingSong(null);
      void loadAll();
    } catch (err: any) {
      pushToast(err.message || "Update failed", "error");
    } finally {
      setSavingMeta(false);
    }
  };

  // Project actions
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjName.trim()) return;
    setCreatingProj(true);
    try {
      await apiFetch("/projects", {
        method: "POST",
        body: JSON.stringify({
          name: newProjName.trim(),
          description: newProjDesc.trim() || undefined,
        }),
      });
      setNewProjName("");
      setNewProjDesc("");
      setShowCreateProject(false);
      setTab("projects");
      pushToast(isKm ? "បានបង្កើតគម្រោងថ្មី" : "Project created", "success");
      void loadAll();
    } catch (err: any) {
      pushToast(err.message || t("common.failed"), "error");
    } finally {
      setCreatingProj(false);
    }
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProj || !editProjName.trim()) return;
    setSavingProj(true);
    try {
      await apiFetch(`/projects/${editingProj.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editProjName.trim(),
          description: editProjDesc.trim() || undefined,
        }),
      });
      pushToast(isKm ? "បានកែប្រែគម្រោង" : "Project updated", "success");
      setEditingProj(null);
      void loadAll();
    } catch (err: any) {
      pushToast(err.message || "Project update failed", "error");
    } finally {
      setSavingProj(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await apiFetch(`/projects/${id}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបគម្រោង" : "Project deleted", "success");
      void loadAll();
    } catch (err: any) {
      pushToast(err.message || t("common.failed"), "error");
    }
  };

  // History & Trash actions
  const handleCancelJob = async (jobType: string, jobId: string) => {
    try {
      await apiFetch(`/jobs/${jobType}/${jobId}/cancel`, { method: "POST" });
      pushToast(isKm ? "បានបោះបង់ការងារ" : "Job cancelled", "success");
      void loadAll();
    } catch (err: any) {
      pushToast(err.message || "Cancel failed", "error");
    }
  };

  const handleRestoreSong = async (id: string) => {
    try {
      await apiFetch(`/library/songs/${id}/restore`, { method: "POST" });
      pushToast(isKm ? "បានស្ដារបទចម្រៀងឡើងវិញ" : "Song restored", "success");
      void loadAll();
    } catch (err: any) {
      pushToast(err.message || "Restore failed", "error");
    }
  };

  const handlePermanentDelete = async (id: string) => {
    try {
      await apiFetch(`/library/songs/${id}/permanent`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបជាអចិន្ត្រៃយ៍" : "Permanently deleted", "success");
      void loadAll();
    } catch (err: any) {
      pushToast(err.message || "Delete failed", "error");
    }
  };

  const sortOptions = useMemo<StudioSelectOption[]>(
    () => [
      { value: "newest", label: isKm ? "ថ្មីបំផុត" : "Newest First" },
      { value: "oldest", label: isKm ? "ចាស់បំផុត" : "Oldest First" },
      { value: "title", label: isKm ? "តាមឈ្មោះ (A–Z)" : "Title (A–Z)" },
      { value: "duration", label: isKm ? "តាមរយៈពេល" : "Duration" },
    ],
    [isKm]
  );

  const filteredSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = songs.filter((s) => {
      if (filterMode === "favorites" && !s.is_favorite) return false;
      if (!q) return true;
      return (
        (s.title || "").toLowerCase().includes(q) ||
        (s.genre || "").toLowerCase().includes(q) ||
        (s.style || "").toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortMode === "oldest") return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
      if (sortMode === "title") return (a.title || "").localeCompare(b.title || "");
      if (sortMode === "duration") return (b.duration_sec || 0) - (a.duration_sec || 0);
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });
  }, [songs, searchQuery, filterMode, sortMode]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) => (p.name || "").toLowerCase().includes(q) || (p.description || "").toLowerCase().includes(q)
    );
  }, [projects, searchQuery]);

  return (
    <AppShell>
      <div className="w-full space-y-4">
        {/* Cardless Header */}
        <div className="pb-3 border-b border-white/[0.06] flex flex-wrap xl:flex-nowrap items-center justify-between gap-2">
          <div>
            <h1 className="text-sm font-semibold text-white flex items-center gap-2">
              <span className="h-6 w-6 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#C084FC] inline-flex items-center justify-center">
                <Folder className="h-3.5 w-3.5" />
              </span>
              <span>{isKm ? "បណ្ណាល័យគម្រោង និងបទចម្រៀង" : "Project Library"}</span>
            </h1>
            <p className="text-[11px] text-slate-400 mt-1">
              {isKm
                ? "គ្រប់គ្រងគម្រោង បទចម្រៀងដែលធ្លាប់ធ្វើ ប្រវត្តិការងារ និងធុងសំរាមនៅកន្លែងតែមួយ"
                : "Create projects, play, edit, or delete your songs, track jobs & manage trash in one workspace"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreateProject((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#9333EA] hover:bg-[#A855F7] px-3 text-xs font-semibold text-white transition-colors"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>{isKm ? "បង្កើតគម្រោង" : "Create Project"}</span>
            </button>
            <Link
              href="/music-studio"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] px-3 text-xs font-medium text-slate-200 transition-colors"
            >
              <Plus className="h-3.5 w-3.5 text-[#C084FC]" />
              <span>{isKm ? "ផលិតបទថ្មី" : "New Song"}</span>
            </Link>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-slate-300 hover:text-white"
              title="Refresh"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Create Project Pop-Up Modal */}
        {showCreateProject && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <form
              onSubmit={handleCreateProject}
              className="studio-tab-enter w-full max-w-md rounded-lg border border-white/[0.12] bg-[#0F142C] p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <FolderPlus className="h-4 w-4 text-[#C084FC]" />
                  <span>{isKm ? "បង្កើតគម្រោងថ្មី" : "Create Project"}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCreateProject(false)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isKm ? "ឈ្មោះគម្រោង *" : "Project Name *"}
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={newProjName}
                    onChange={(e) => setNewProjName(e.target.value)}
                    placeholder={isKm ? "ឧ. Album 2026..." : "e.g. Summer Album 2026"}
                    className="w-full h-9 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 text-white placeholder:text-slate-500 hover:border-white/[0.16] focus:border-white/[0.26] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isKm ? "ការពិពណ៌នាខ្លី (ស្រេចចិត្ត)" : "Description (optional)"}
                  </label>
                  <input
                    type="text"
                    value={newProjDesc}
                    onChange={(e) => setNewProjDesc(e.target.value)}
                    placeholder={isKm ? "ព័ត៌មានបន្ថែម..." : "Short notes about this project"}
                    className="w-full h-9 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 text-white placeholder:text-slate-500 hover:border-white/[0.16] focus:border-white/[0.26] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateProject(false)}
                  className="h-8 rounded-lg border border-white/[0.08] px-3 text-xs text-slate-300 hover:text-white"
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={creatingProj || !newProjName.trim()}
                  className="h-8 rounded-lg bg-[#9333EA] hover:bg-[#A855F7] px-4 text-xs font-semibold text-white disabled:opacity-40"
                >
                  {creatingProj ? "..." : isKm ? "បង្កើតគម្រោង" : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Unified Tabs + Search + Sort Row */}
        <div className="pb-3 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: "songs", label: isKm ? "បទចម្រៀង" : "Songs", count: songs.length },
                { id: "projects", label: isKm ? "គម្រោង" : "Projects", count: projects.length },
                { id: "history", label: isKm ? "ជួរ និងប្រវត្តិ" : "Queue & History", count: historyJobs.length },
                { id: "trash", label: isKm ? "ធុងសំរាម" : "Trash", count: trashSongs.length },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#9333EA]/20 text-[#E9D5FF] border border-[#A855F7]/35"
                      : "text-slate-400 hover:text-white border border-transparent hover:bg-white/[0.04]"
                  }`}
                >
                  <span>{item.label}</span>
                  <span className="text-[10px] tabular-nums opacity-75">({item.count})</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 flex-nowrap shrink-0">
            {(tab === "songs" || tab === "projects") && (
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isKm ? "ស្វែងរក..." : "Search..."}
                  className="h-8 w-36 sm:w-44 rounded-lg border border-white/[0.08] bg-white/[0.02] pl-8 pr-2.5 text-xs text-white placeholder:text-slate-500 hover:border-white/[0.16] focus:border-white/[0.26] focus:outline-none"
                />
              </div>
            )}
            {tab === "songs" && (
              <>
                <button
                  type="button"
                  onClick={() => setFilterMode((m) => (m === "all" ? "favorites" : "all"))}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
                    filterMode === "favorites"
                      ? "border-rose-500/40 bg-rose-500/15 text-rose-200"
                      : "border-white/[0.08] bg-white/[0.02] text-slate-300 hover:text-white"
                  }`}
                >
                  <Heart className={`h-3 w-3 ${filterMode === "favorites" ? "fill-current" : ""}`} />
                  <span>{isKm ? "សំណព្វ" : "Favorites"}</span>
                </button>
                <StudioSelect
                  value={sortMode}
                  onChange={(v) => setSortMode(v as SortMode)}
                  options={sortOptions}
                  className="w-auto shrink-0"
                  triggerClassName="!h-8 !min-h-0 !py-0 text-[11px] whitespace-nowrap"
                  minMenuWidth={0}
                />
              </>
            )}
          </div>
        </div>

        {loadError && (
          <div className="flex items-center gap-2 text-xs text-rose-300 py-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {/* TAB 1: SONGS */}
        {tab === "songs" && (
          <div className="divide-y divide-white/[0.06]">
            {filteredSongs.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                {loading
                  ? t("common.loading")
                  : isKm
                    ? "មិនទាន់មានបទចម្រៀងនៅឡើយទេ។"
                    : "No songs found yet."}
              </div>
            ) : (
              filteredSongs.map((song) => {
                const isCurrent = currentTrack?.id === song.id;
                const activePlay = isCurrent && isPlaying;
                return (
                  <div
                    key={song.id}
                    className="py-2.5 px-1 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() =>
                          playTrack({
                            id: song.id,
                            title: song.title || "Untitled",
                            subtitle: song.genre || song.source_type || song.style,
                            url: song.download_url || song.audio_url || song.url || "",
                            peaks: song.waveform_peaks,
                            artworkUrl: song.cover_url,
                          })
                        }
                        className="h-8 w-8 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#C084FC] hover:bg-[#9333EA]/30 inline-flex items-center justify-center shrink-0 transition-colors"
                      >
                        {activePlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </button>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{song.title || "Untitled Track"}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {[song.genre || song.style, fmtDuration(song.duration_sec)].filter(Boolean).join(" · ")}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void toggleFavorite(song)}
                        className={`h-7 w-7 rounded-md inline-flex items-center justify-center transition-colors ${
                          song.is_favorite ? "text-rose-400" : "text-slate-400 hover:text-white"
                        }`}
                        title="Favorite"
                      >
                        <Heart className={`h-3.5 w-3.5 ${song.is_favorite ? "fill-current" : ""}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSong(song);
                          setEditTitle(song.title || "");
                          setEditGenre(song.genre || "");
                        }}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] px-2 text-[11px] text-slate-300 hover:text-white"
                        title="Edit"
                      >
                        <Pencil className="h-3 w-3" />
                        <span className="hidden sm:inline">{isKm ? "កែ" : "Edit"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteSong(song.id)}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.02] hover:border-rose-500/40 hover:bg-rose-500/10 px-2 text-[11px] text-slate-300 hover:text-rose-300"
                        title="Delete"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span className="hidden sm:inline">{isKm ? "លុប" : "Delete"}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 2: PROJECTS */}
        {tab === "projects" && (
          <div className="divide-y divide-white/[0.06]">
            {filteredProjects.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-xs text-slate-400">
                  {isKm ? "មិនទាន់មានគម្រោងនៅឡើយទេ។" : "No projects yet."}
                </p>
                <button
                  type="button"
                  onClick={() => setShowCreateProject(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#9333EA]/20 border border-[#A855F7]/35 px-3 text-xs font-medium text-[#E9D5FF]"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>{isKm ? "បង្កើតគម្រោងដំបូង" : "Create your first project"}</span>
                </button>
              </div>
            ) : (
              filteredProjects.map((proj) => (
                <div
                  key={proj.id}
                  className="py-2.5 px-1 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="h-8 w-8 rounded-lg bg-[#9333EA]/15 border border-[#A855F7]/25 text-[#C084FC] inline-flex items-center justify-center shrink-0">
                      <Folder className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{proj.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {proj.description || (isKm ? "គម្រោងតន្ត្រី" : "Music project")}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Link
                      href={`/projects/${proj.id}`}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] px-2.5 text-[11px] text-slate-200"
                    >
                      <span>{isKm ? "បើក" : "Open"}</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProj(proj);
                        setEditProjName(proj.name || "");
                        setEditProjDesc(proj.description || "");
                      }}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] px-2 text-[11px] text-slate-300 hover:text-white"
                    >
                      <Pencil className="h-3 w-3" />
                      <span className="hidden sm:inline">{isKm ? "កែ" : "Edit"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteProject(proj.id)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.02] hover:border-rose-500/40 hover:bg-rose-500/10 px-2 text-[11px] text-slate-300 hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span className="hidden sm:inline">{isKm ? "លុប" : "Delete"}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: QUEUE & HISTORY */}
        {tab === "history" && (
          <div className="divide-y divide-white/[0.06]">
            {historyJobs.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                {isKm ? "មិនទាន់មានប្រវត្តិការងារនៅឡើយទេ។" : "No job history yet."}
              </div>
            ) : (
              historyJobs.map((job) => (
                <div key={job.id} className="py-2.5 px-1 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Clock className="h-4 w-4 text-[#C084FC] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">
                        {job.title || job.job_type || "Audio Job"}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {job.status} · {job.created_at ? new Date(job.created_at).toLocaleString() : ""}
                      </div>
                    </div>
                  </div>
                  {(job.status === "queued" || job.status === "processing") && (
                    <button
                      type="button"
                      onClick={() => void handleCancelJob(job.job_type || "music", job.id)}
                      className="h-7 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 text-[11px] text-rose-300 hover:bg-rose-500/20"
                    >
                      {isKm ? "បោះបង់" : "Cancel"}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 4: TRASH */}
        {tab === "trash" && (
          <div className="divide-y divide-white/[0.06]">
            {trashSongs.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                {isKm ? "ធុងសំរាមទទេ។" : "Trash is empty."}
              </div>
            ) : (
              trashSongs.map((song) => (
                <div key={song.id} className="py-2.5 px-1 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Disc3 className="h-4 w-4 text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">{song.title || "Untitled"}</div>
                      <div className="text-[11px] text-slate-400">{song.genre || "Audio"}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleRestoreSong(song.id)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 text-[11px] text-emerald-300 hover:bg-emerald-500/20"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>{isKm ? "ស្ដារឡើងវិញ" : "Restore"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handlePermanentDelete(song.id)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 text-[11px] text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{isKm ? "លុបរហូត" : "Delete Forever"}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Edit Song Modal */}
        {editingSong && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <form
              onSubmit={saveSongMeta}
              className="w-full max-w-md rounded-lg border border-white/[0.12] bg-[#0F142C] p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">{isKm ? "កែប្រែព័ត៌មានបទ" : "Edit Song"}</h2>
                <button type="button" onClick={() => setEditingSong(null)} className="text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">{isKm ? "ចំណងជើង" : "Title"}</label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full h-9 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 text-white hover:border-white/[0.16] focus:border-white/[0.26] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">{isKm ? "ប្រភេទតន្ត្រី" : "Genre / Style"}</label>
                  <input
                    type="text"
                    value={editGenre}
                    onChange={(e) => setEditGenre(e.target.value)}
                    className="w-full h-9 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 text-white hover:border-white/[0.16] focus:border-white/[0.26] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSong(null)}
                  className="h-8 rounded-lg border border-white/[0.08] px-3 text-xs text-slate-300 hover:text-white"
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={savingMeta}
                  className="h-8 rounded-lg bg-[#9333EA] hover:bg-[#A855F7] px-4 text-xs font-semibold text-white disabled:opacity-40"
                >
                  {savingMeta ? "..." : isKm ? "រក្សាទុក" : "Save"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Edit Project Modal */}
        {editingProj && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <form
              onSubmit={handleSaveProject}
              className="w-full max-w-md rounded-lg border border-white/[0.12] bg-[#0F142C] p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">{isKm ? "កែប្រែគម្រោង" : "Edit Project"}</h2>
                <button type="button" onClick={() => setEditingProj(null)} className="text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">{isKm ? "ឈ្មោះគម្រោង" : "Project Name"}</label>
                  <input
                    type="text"
                    required
                    value={editProjName}
                    onChange={(e) => setEditProjName(e.target.value)}
                    className="w-full h-9 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 text-white hover:border-white/[0.16] focus:border-white/[0.26] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">{isKm ? "ការពិពណ៌នា" : "Description"}</label>
                  <input
                    type="text"
                    value={editProjDesc}
                    onChange={(e) => setEditProjDesc(e.target.value)}
                    className="w-full h-9 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 text-white hover:border-white/[0.16] focus:border-white/[0.26] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProj(null)}
                  className="h-8 rounded-lg border border-white/[0.08] px-3 text-xs text-slate-300 hover:text-white"
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={savingProj}
                  className="h-8 rounded-lg bg-[#9333EA] hover:bg-[#A855F7] px-4 text-xs font-semibold text-white disabled:opacity-40"
                >
                  {savingProj ? "..." : isKm ? "រក្សាទុក" : "Save"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
