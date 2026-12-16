"use client";

import { useEffect, useState } from "react";
import { getApiBase } from "@/lib/api";

export interface AdminLiveSnapshot {
  timestamp: string;
  database_ok: boolean;
  total_users: number;
  active_users: number;
  total_songs: number;
  active_jobs: number;
  failed_jobs: number;
  cpu_count: number;
  load_avg_1m: number;
  recent_events?: Array<{
    id: string;
    action: string;
    target_type?: string | null;
    created_at?: string | null;
  }>;
}

export function useAdminLiveStream(enabled = true) {
  const [snapshot, setSnapshot] = useState<AdminLiveSnapshot | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || typeof EventSource === "undefined") {
      return;
    }

    const url = `${getApiBase()}/admin/live/stream`;
    const es = new EventSource(url, { withCredentials: true });

    const onTelemetry = (event: MessageEvent) => {
      try {
        const parsed = JSON.parse(event.data) as AdminLiveSnapshot;
        setSnapshot(parsed);
        setConnected(true);
      } catch {
        // ignore malformed frames
      }
    };

    es.addEventListener("telemetry", onTelemetry as EventListener);
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);

    return () => {
      es.removeEventListener("telemetry", onTelemetry as EventListener);
      es.close();
      setConnected(false);
    };
  }, [enabled]);

  return { snapshot, connected };
}
