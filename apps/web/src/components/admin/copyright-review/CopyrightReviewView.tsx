"use client";

/**
 * Copyright & Voice-Rights Takedown review console.
 *
 * Uses the existing secure Admin API (`/admin/copyright/takedowns`). It does
 * NOT touch customer auth: all calls go through the Admin portal host, and the
 * backend enforces `require_admin`. The four protected voices (Keo Sarath,
 * Pen Ran, Sinn Sisamouth, In Yeng) are hard-blocked server-side and can never
 * be deactivated from this console.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";
import styles from "./CopyrightReviewView.module.css";

interface TakedownItem {
  id: string;
  reporter_name: string;
  reporter_email: string;
  target_type: string;
  target_reference: string;
  target_voice_model_id: string | null;
  target_voice_is_protected?: boolean;
  target_job_copyright_status?: string | null;
  claim?: string;
  review_notes?: string | null;
  reviewed_at?: string | null;
  status: string;
  action_taken: string | null;
  created_at: string | null;
}

const FILTERS = ["all", "received", "under_review", "actioned", "rejected"] as const;
type Filter = (typeof FILTERS)[number];

const statusClass = (status: string): string => {
  switch (status) {
    case "under_review":
      return styles.statusunderreview;
    case "actioned":
      return styles.statusactioned;
    case "rejected":
      return styles.statusrejected;
    default:
      return styles.statusreceived;
  }
};

const statusLabel = (status: string): string => {
  switch (status) {
    case "under_review":
      return "Under review";
    case "actioned":
      return "Approved (Actioned)";
    case "rejected":
      return "Rejected";
    default:
      return "Received";
  }
};

export function CopyrightReviewView() {
  const [items, setItems] = useState<TakedownItem[]>([]);
  const [filter, setFilter] = useState<Filter>("received");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selected, setSelected] = useState<TakedownItem | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewStatus, setReviewStatus] = useState("under_review");
  const [deactivateVoiceModel, setDeactivateVoiceModel] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = filter === "all" ? "" : `?status_filter=${encodeURIComponent(filter)}`;
      const data = await apiFetch<{ items: TakedownItem[] }>(`/admin/copyright/takedowns${query}`);
      setItems(data.items || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load takedown requests.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.reporter_name.toLowerCase().includes(q) ||
        item.reporter_email.toLowerCase().includes(q) ||
        item.target_reference.toLowerCase().includes(q) ||
        item.target_type.toLowerCase().includes(q) ||
        (item.claim || "").toLowerCase().includes(q)
    );
  }, [items, searchQuery]);

  const openReview = (item: TakedownItem) => {
    setSelected(item);
    setReviewNotes(item.review_notes || "");
    setReviewStatus(item.status === "received" ? "under_review" : item.status);
    setDeactivateVoiceModel(false);
    setSuccess(null);
    setError(null);
  };

  const canDeactivateSelectedVoice = Boolean(
    selected &&
      selected.target_voice_model_id &&
      !selected.target_voice_is_protected &&
      reviewStatus === "actioned"
  );

  const submitReview = async (overrideStatus?: "under_review" | "actioned" | "rejected") => {
    if (!selected) return;
    const targetStatus = overrideStatus ?? reviewStatus;
    const allowDeactivate = Boolean(
      selected.target_voice_model_id &&
        !selected.target_voice_is_protected &&
        targetStatus === "actioned" &&
        deactivateVoiceModel
    );
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/admin/copyright/takedowns/${selected.id}/review`, {
        method: "POST",
        body: JSON.stringify({
          status: targetStatus,
          review_notes: reviewNotes.trim() || null,
          deactivate_voice_model_id: allowDeactivate ? selected.target_voice_model_id : null,
        }),
      });
      setSuccess(`Takedown ${selected.id.slice(0, 8)} updated to "${statusLabel(targetStatus)}".`);
      setSelected(null);
      setDeactivateVoiceModel(false);
      await load();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Review failed. Protected voice models cannot be deactivated via takedown.";
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell>
      <div className={styles.wrap}>
        <div className={styles.header}>
          <div>
            <h1 className={styles.title}>Copyright &amp; Voice-Rights Takedown</h1>
            <p className={styles.subtitle}>
              Review rights-holder notices. Nothing is deactivated automatically; protected voices
              (Keo Sarath, Pen Ran, Sinn Sisamouth, In Yeng) are hard-blocked server-side.
            </p>
          </div>
          <div className={styles.controls}>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reporter, target, or claim…"
              aria-label="Search takedown requests"
              className={styles.searchInput}
            />
            <div className={styles.filters}>
              {FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`${styles.filterButton} ${filter === f ? styles.filterButtonActive : ""}`}
                >
                  {f.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && <div className={`${styles.notice} ${styles.noticeError}`}>{error}</div>}
        {success && <div className={`${styles.notice} ${styles.noticeSuccess}`}>{success}</div>}

        {loading ? (
          <div className={styles.empty}>Loading takedown requests…</div>
        ) : filteredItems.length === 0 ? (
          <div className={styles.empty}>No takedown requests match the current filter.</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Received</th>
                  <th>Reporter</th>
                  <th>Target</th>
                  <th>Claim</th>
                  <th>Status</th>
                  <th>Action</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => (
                  <tr key={item.id}>
                    <td>{item.created_at ? new Date(item.created_at).toLocaleString() : "—"}</td>
                    <td>
                      <div>{item.reporter_name}</div>
                      <div className={styles.subtitle}>{item.reporter_email}</div>
                    </td>
                    <td>
                      <div className={styles.targetRow}>
                        <span>{item.target_type}</span>
                        {item.target_voice_is_protected && (
                          <span className={styles.protectedBadge}>Protected Voice</span>
                        )}
                        {item.target_job_copyright_status && (
                          <span className={styles.badge}>
                            Copyright: {item.target_job_copyright_status.replaceAll("_", " ")}
                          </span>
                        )}
                      </div>
                      <div className={styles.subtitle}>{item.target_reference}</div>
                    </td>
                    <td className={styles.claimCell}>
                      {item.claim ? (
                        <span title={item.claim}>
                          {item.claim.length > 100 ? `${item.claim.slice(0, 100)}…` : item.claim}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      <span className={`${styles.badge} ${statusClass(item.status)}`}>
                        {statusLabel(item.status)}
                      </span>
                    </td>
                    <td>{item.action_taken || "—"}</td>
                    <td>
                      <button
                        type="button"
                        className={`${styles.button} ${styles.buttonGhost}`}
                        onClick={() => openReview(item)}
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <div className={styles.drawer} role="dialog" aria-modal="true" aria-label="Review takedown notice">
          <div className={styles.drawerPanel}>
            <h2 className={styles.drawerTitle}>Review Takedown Notice</h2>
            <div className={styles.field}>
              <span className={styles.fieldLabel}>Reporter</span>
              <span>
                {selected.reporter_name} · {selected.reporter_email}
              </span>
            </div>
            <div className={styles.field}>
              <span className={styles.fieldLabel}>Target</span>
              <div className={styles.targetRow}>
                <span>
                  {selected.target_type}: {selected.target_reference}
                </span>
                {selected.target_voice_is_protected && (
                  <span className={styles.protectedBadge}>Protected Voice</span>
                )}
                {selected.target_job_copyright_status && (
                  <span className={styles.badge}>
                    Copyright: {selected.target_job_copyright_status.replaceAll("_", " ")}
                  </span>
                )}
              </div>
            </div>
            {selected.claim && (
              <div className={styles.field}>
                <span className={styles.fieldLabel}>Claim statement</span>
                <div className={styles.claimBox}>{selected.claim}</div>
              </div>
            )}
            {selected.reviewed_at && (
              <div className={styles.field}>
                <span className={styles.fieldLabel}>Last reviewed</span>
                <span>{new Date(selected.reviewed_at).toLocaleString()}</span>
              </div>
            )}
            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="review-status">
                Set status
              </label>
              <select
                id="review-status"
                value={reviewStatus}
                onChange={(e) => {
                  const next = e.target.value;
                  setReviewStatus(next);
                  if (next !== "actioned") setDeactivateVoiceModel(false);
                }}
                className={styles.select}
              >
                <option value="under_review">Under review</option>
                <option value="actioned">Approved (Actioned)</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="review-notes">
                Internal review notes
              </label>
              <textarea
                id="review-notes"
                className={styles.textarea}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Reasoning, evidence checked, follow-up actions…"
              />
            </div>

            {canDeactivateSelectedVoice && (
              <label className={styles.dangerToggle}>
                <input
                  type="checkbox"
                  checked={deactivateVoiceModel}
                  onChange={(e) => setDeactivateVoiceModel(e.target.checked)}
                />
                <span>
                  Deactivate non-protected target voice model ({selected.target_reference}) as part
                  of this actioned takedown
                </span>
              </label>
            )}

            <p className={styles.protectedHint}>
              Protected voices (Keo Sarath, Pen Ran, Sinn Sisamouth, In Yeng) are immutable and
              cannot be deactivated from this console.
            </p>
            <div className={styles.actions}>
              <button
                type="button"
                className={`${styles.button} ${styles.buttonApprove}`}
                onClick={() => submitReview("actioned")}
                disabled={busy}
              >
                {busy ? "Saving…" : "Approve"}
              </button>
              <button
                type="button"
                className={`${styles.button} ${styles.buttonDanger}`}
                onClick={() => submitReview("rejected")}
                disabled={busy}
              >
                {busy ? "Saving…" : "Reject"}
              </button>
              <button
                type="button"
                className={`${styles.button} ${styles.buttonPrimary}`}
                onClick={() => submitReview()}
                disabled={busy}
              >
                {busy ? "Saving…" : "Save review"}
              </button>
              <button
                type="button"
                className={`${styles.button} ${styles.buttonGhost}`}
                onClick={() => setSelected(null)}
                disabled={busy}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
