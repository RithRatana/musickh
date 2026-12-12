"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Disc3,
  Heart,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StudioTrackCard } from "@/components/StudioTrackCard";
import { usePlayer } from "@/components/AudioPlayer";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

type SortMode = "newest" | "oldest" | "title" | "duration";

export default function LibraryPage() {
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const { pushToast } = useToast();
  const { locale, t } = useI18n();
  const isKm = locale === "km";

  const [songs, setSongs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "favorites">("all");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("filter") === "favorites") {
      setFilterMode("favorites");
    }
  }, []);
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Inline Metadata Editor Modal
  const [editingSong, setEditingSong] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editGenre, setEditGenre] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);

  const loadSongs = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiFetch<{ items: any[] }>("/library/songs");
      setSongs(res.items);
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error
          ? err.message
          : isKm
          ? "មិនអាចផ្ទុកបណ្ណាល័យតន្ត្រីបានទេ។"
          : "Failed to load your music library."
      );
    } finally {
      setLoading(false);
    }
  }, [isKm]);

  useEffect(() => {
    loadSongs();
  }, [loadSongs]);

  const toggleFavorite = async (song: any) => {
    try {
      await apiFetch(`/library/songs/${song.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_favorite: !song.is_favorite }),
      });
      loadSongs();
    } catch (err: any) {
      pushToast(err.message || "Update failed", "error");
    }
  };

  const deleteSong = async (id: string) => {
    try {
      await apiFetch(`/library/songs/${id}`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបបទចម្រៀង" : "Track deleted", "success");
      loadSongs();
    } catch (err: any) {
      pushToast(err.message || "Delete failed", "error");
    }
  };

  const openMetadataModal = (song: any) => {
    setEditingSong(song);
    setEditTitle(song.title || "");
    setEditGenre(song.genre || "");
  };

  const saveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSong) return;
    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      pushToast(isKm ? "សូមបញ្ចូលចំណងជើងបទ" : "Title is required.", "error");
      return;
    }
    setSavingMeta(true);
    try {
      await apiFetch(`/library/songs/${editingSong.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: trimmedTitle,
          genre: editGenre.trim(),
        }),
      });
      pushToast(isKm ? "បានកែប្រែព័ត៌មានបទចម្រៀង" : "Track metadata updated!", "success");
      setEditingSong(null);
      loadSongs();
    } catch (err: any) {
      pushToast(err.message || "Metadata update failed", "error");
    } finally {
      setSavingMeta(false);
    }
  };

  const visibleSongs = songs
    .filter((s) => {
      if (filterMode === "favorites" && !s.is_favorite) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (s.title || "").toLowerCase().includes(q) ||
        (s.genre || "").toLowerCase().includes(q) ||
        (s.source_type || "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sortMode === "oldest") {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortMode === "title") {
        return (a.title || "").localeCompare(b.title || "");
      }
      if (sortMode === "duration") {
        return (b.duration_seconds || 0) - (a.duration_seconds || 0);
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  const favCount = songs.filter((s) => s.is_favorite).length;

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-[#B026FF]/10 border border-[#B026FF]/20 text-[#B026FF] inline-flex items-center justify-center">
                <Disc3 className="h-5 w-5" />
              </span>
              <span>{t("library.title")}</span>
            </h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">{t("library.subtitle")}</p>
          </div>

          <Link
            href="/create"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg btn-primary px-4 text-xs font-semibold shrink-0"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>{t("nav.create")}</span>
          </Link>
        </div>

        {/* Filter, Sort & View Bar */}
        <div className="studio-panel rounded-xl p-3 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ease-out border ${
                filterMode === "all"
                  ? "bg-[#B026FF]/10 text-[#B026FF] border-[#B026FF]/25"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              {t("library.all")} ({songs.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode("favorites")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ease-out border ${
                filterMode === "favorites"
                  ? "bg-[#B026FF]/10 text-[#B026FF] border-[#B026FF]/25"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <Heart className="h-3.5 w-3.5" fill={filterMode === "favorites" ? "currentColor" : "none"} />
              <span>
                {t("library.favorites")} ({favCount})
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("library.searchPlaceholder")}
                className="w-full h-9 rounded-lg studio-input pl-8 pr-3 text-xs"
              />
            </div>

            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort tracks"
              className="h-9 rounded-lg studio-input px-2.5 text-xs font-medium"
            >
              <option value="newest">{isKm ? "ថ្មីបំផុត" : "Newest"}</option>
              <option value="oldest">{isKm ? "ចាស់បំផុត" : "Oldest"}</option>
              <option value="title">{isKm ? "តាមចំណងជើង (A-Z)" : "Title (A-Z)"}</option>
              <option value="duration">{isKm ? "រយៈពេលវែងបំផុត" : "Longest Duration"}</option>
            </select>

            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded-md transition ${
                  viewMode === "grid"
                    ? "bg-[var(--bg-panel)] text-[#B026FF] shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
                aria-label="Album grid view"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`p-1.5 rounded-md transition ${
                  viewMode === "list"
                    ? "bg-[var(--bg-panel)] text-[#B026FF] shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
                aria-label="Track list view"
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Library Album Grid / Track List / Explicit Error State */}
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="studio-panel rounded-xl h-72 animate-pulse" />
            ))}
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-[#FF2BD6] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-[#FF2BD6]">
                  {isKm ? "បរាជ័យក្នុងការផ្ទុកបណ្ណាល័យតន្ត្រី" : "Unable to load your library"}
                </div>
                <p className="text-xs text-[#FF2BD6] mt-0.5">{loadError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadSongs}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#FF2BD6]/35 bg-white px-3.5 text-xs font-semibold text-[#FF2BD6] hover:bg-[#FF2BD6]/14 transition shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{isKm ? "ព្យាយាមម្ដងទៀត" : "Retry"}</span>
            </button>
          </div>
        ) : visibleSongs.length === 0 ? (
          <div className="studio-panel rounded-xl p-14 text-center space-y-3">
            <Disc3 className="h-10 w-10 text-[#B026FF]/50 mx-auto" />
            <p className="text-sm font-semibold">
              {songs.length === 0
                ? isKm
                  ? "បណ្ណាល័យទទេ — សូមបង្កើតបទដំបូងនៅក្នុង Create Music!"
                  : "Your library is empty — synthesize your first track in Create Music!"
                : isKm
                ? "រកមិនឃើញបទចម្រៀងដែលត្រូវនឹងការស្វែងរកទេ។"
                : "No tracks match your active filter."}
            </p>
          </div>
        ) : viewMode === "grid" ? (
          <div className="cascade-drop grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {visibleSongs.map((s) => (
              <div key={s.id} className="relative group/meta">
                <StudioTrackCard
                  song={s}
                  variant="album"
                  isCurrent={currentTrack?.id === s.id}
                  isPlaying={isPlaying}
                  onPlay={() =>
                    s.download_url &&
                    playTrack({
                      id: s.id,
                      title: s.title,
                      subtitle: s.genre || s.source_type,
                      url: s.download_url,
                      peaks: s.waveform_peaks,
                    })
                  }
                  onToggleFavorite={() => toggleFavorite(s)}
                  onDelete={() => deleteSong(s.id)}
                />
                <button
                  type="button"
                  onClick={() => openMetadataModal(s)}
                  title={isKm ? "កែព័ត៌មានបទ" : "Edit metadata"}
                  className="absolute top-3 left-3 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 border border-[#E5E7EB] text-[#525252] hover:text-[#B026FF] hover:border-[#B026FF]/40 shadow-xs transition"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="cascade-drop space-y-3">
            {visibleSongs.map((s) => (
              <div key={s.id} className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <StudioTrackCard
                    song={s}
                    variant="row"
                    isCurrent={currentTrack?.id === s.id}
                    isPlaying={isPlaying}
                    onPlay={() =>
                      s.download_url &&
                      playTrack({
                        id: s.id,
                        title: s.title,
                        subtitle: s.genre || s.source_type,
                        url: s.download_url,
                        peaks: s.waveform_peaks,
                      })
                    }
                    onToggleFavorite={() => toggleFavorite(s)}
                    onDelete={() => deleteSong(s.id)}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => openMetadataModal(s)}
                  title={isKm ? "កែព័ត៌មានបទ" : "Edit metadata"}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#525252] hover:text-[#B026FF] hover:border-[#B026FF]/40 transition shrink-0"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Inline Metadata Edit Modal */}
        {editingSong && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={saveMetadata}
              className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#171717]">
                  {isKm ? "កែសម្រួលព័ត៌មានបទចម្រៀង" : "Edit Track Metadata"}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingSong(null)}
                  className="p-1.5 rounded-lg text-[#737373] hover:text-[#171717] hover:bg-[#F5F5F5]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-[#525252] mb-1">
                    {isKm ? "ចំណងជើងបទ" : "Track Title"}
                  </label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full h-9 rounded-lg studio-input px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#525252] mb-1">
                    {isKm ? "ប្រភេទភ្លេង (Genre)" : "Genre"}
                  </label>
                  <input
                    type="text"
                    value={editGenre}
                    onChange={(e) => setEditGenre(e.target.value)}
                    placeholder="Khmer Pop"
                    className="w-full h-9 rounded-lg studio-input px-3 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSong(null)}
                  className="h-9 rounded-lg btn-secondary px-4 text-xs font-semibold"
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={savingMeta}
                  className="h-9 rounded-lg btn-primary px-4 text-xs font-semibold disabled:opacity-50"
                >
                  {savingMeta ? (isKm ? "កំពុងរក្សាទុក..." : "Saving...") : isKm ? "រក្សាទុក" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
