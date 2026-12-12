"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, RotateCcw, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";

interface DeletedSong {
  id: string;
  title: string;
  source_type: string;
  duration_seconds?: number | null;
  deleted_at?: string | null;
}

export default function TrashPage() {
  const { locale } = useI18n();
  const { pushToast } = useToast();
  const isKm = locale === "km";
  const [songs, setSongs] = useState<DeletedSong[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadTrash = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiFetch<{ items: DeletedSong[] }>("/library/trash");
      setSongs(response.items);
    } catch (error: unknown) {
      pushToast(error instanceof Error ? error.message : isKm ? "មិនអាចផ្ទុកធុងសំរាមបានទេ។" : "Unable to load Trash.", "error");
    } finally {
      setLoading(false);
    }
  }, [isKm, pushToast]);

  useEffect(() => {
    loadTrash();
  }, [loadTrash]);

  const restoreSong = async (song: DeletedSong) => {
    setBusyId(song.id);
    try {
      await apiFetch(`/library/songs/${song.id}/restore`, { method: "POST" });
      pushToast(isKm ? "បានស្ដារចម្រៀងឡើងវិញ" : "Song restored.", "success");
      await loadTrash();
    } catch (error: unknown) {
      pushToast(error instanceof Error ? error.message : isKm ? "ការស្ដារបរាជ័យ" : "Restore failed.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const permanentlyDeleteSong = async (song: DeletedSong) => {
    const confirmed = window.confirm(
      isKm
        ? `លុប “${song.title}” ជាអចិន្ត្រៃយ៍? សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ។`
        : `Permanently delete “${song.title}”? This cannot be undone.`,
    );
    if (!confirmed) return;
    setBusyId(song.id);
    try {
      await apiFetch(`/library/songs/${song.id}/permanent`, { method: "DELETE" });
      pushToast(isKm ? "បានលុបចម្រៀងជាអចិន្ត្រៃយ៍" : "Song permanently deleted.", "success");
      await loadTrash();
    } catch (error: unknown) {
      pushToast(error instanceof Error ? error.message : isKm ? "ការលុបបរាជ័យ" : "Permanent delete failed.", "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-[#171717]">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 text-[#FF2BD6]">
              <Trash2 className="h-5 w-5" />
            </span>
            <span>{isKm ? "ធុងសំរាម" : "Trash"}</span>
          </h1>
          <p className="mt-1 text-sm text-[#737373]">
            {isKm ? "ស្ដារចម្រៀង ឬលុបចេញជាអចិន្ត្រៃយ៍។" : "Restore removed songs or permanently delete them."}
          </p>
        </div>

        {loading ? (
          <div className="studio-panel rounded-xl p-8 text-sm text-[#737373]">{isKm ? "កំពុងផ្ទុក..." : "Loading Trash..."}</div>
        ) : songs.length === 0 ? (
          <div className="studio-panel rounded-xl p-12 text-center text-sm text-[#737373]">
            <Trash2 className="mx-auto mb-3 h-8 w-8 text-[#A1A1AA]" />
            {isKm ? "ធុងសំរាមទទេ។" : "Trash is empty."}
          </div>
        ) : (
          <div className="space-y-3">
            {songs.map((song) => (
              <div key={song.id} className="studio-panel flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF8CE8]" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#171717]">{song.title}</div>
                    <div className="mt-1 text-xs text-[#737373]">
                      {song.source_type} {song.deleted_at ? `• ${new Date(song.deleted_at).toLocaleDateString()}` : ""}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === song.id}
                    onClick={() => restoreSong(song)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#B026FF]/30 bg-[#B026FF]/10 px-3 text-xs font-semibold text-[#B026FF] transition hover:bg-[#B026FF]/15 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {isKm ? "ស្ដារ" : "Restore"}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === song.id}
                    onClick={() => permanentlyDeleteSong(song)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#FF2BD6]/35 bg-[#FF2BD6]/14 px-3 text-xs font-semibold text-[#FF2BD6] transition hover:bg-[#FF2BD6]/14 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {isKm ? "លុបជាអចិន្ត្រៃយ៍" : "Delete permanently"}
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
