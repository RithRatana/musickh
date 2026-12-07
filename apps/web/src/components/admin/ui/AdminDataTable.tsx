"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Search, ShieldAlert } from "lucide-react";

export interface AdminColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  render: (row: T, index: number) => React.ReactNode;
}

export interface AdminDataTableProps<T> {
  rows: T[];
  columns: AdminColumn<T>[];
  rowKey: (row: T, index: number) => string;
  isKm: boolean;
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  emptyMessage?: string;
  pageSize?: number;
  exportFilename?: string;
  toolbarExtra?: React.ReactNode;
}

export function AdminDataTable<T>({
  rows,
  columns,
  rowKey,
  isKm,
  searchPlaceholder,
  searchFilter,
  emptyMessage,
  pageSize = 20,
  exportFilename,
  toolbarExtra,
}: AdminDataTableProps<T>) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    if (!search.trim() || !searchFilter) return rows;
    const q = search.trim().toLowerCase();
    return rows.filter((r) => searchFilter(r, q));
  }, [rows, search, searchFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const exportJson = () => {
    if (!exportFilename) return;
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportFilename}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {(searchFilter || toolbarExtra || exportFilename) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {toolbarExtra}
            <span className="text-[11px] font-medium text-[#737373]">
              {isKm ? `សរុប ${filtered.length} កំណត់ត្រា` : `${filtered.length} record(s)`}
            </span>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {searchFilter && (
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737373]" />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder={searchPlaceholder || (isKm ? "ស្វែងរក..." : "Search...")}
                  className="admin-input w-full rounded-lg pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
            )}
            {exportFilename && (
              <button
                type="button"
                onClick={exportJson}
                className="btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                JSON
              </button>
            )}
          </div>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-8 text-center text-xs text-[#737373]">
          <ShieldAlert className="h-5 w-5 mx-auto mb-2 text-[#A1A1AA]" />
          {emptyMessage || (isKm ? "មិនមានទិន្នន័យត្រូវបង្ហាញទេ។" : "No records found.")}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[11px] uppercase text-[#737373]">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`py-2.5 pr-4 font-semibold ${col.align === "right" ? "text-right" : "text-left"}`}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {visible.map((row, idx) => (
                <tr key={rowKey(row, idx)} className="hover:bg-white/[0.02]">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`py-3 pr-4 ${col.align === "right" ? "text-right" : "text-left"}`}
                    >
                      {col.render(row, idx)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-xs text-[#737373]">
          <span>
            {isKm ? `ទំព័រ ${safePage} / ${totalPages}` : `Page ${safePage} of ${totalPages}`}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              {isKm ? "មុន" : "Prev"}
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold disabled:opacity-40"
            >
              {isKm ? "បន្ទាប់" : "Next"}
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
