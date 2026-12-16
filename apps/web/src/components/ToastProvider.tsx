"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";

interface Toast {
  id: string;
  message: string;
  type: "success" | "error" | "info";
}

interface ToastContextValue {
  pushToast: (message: string, type?: Toast["type"]) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const { t: translate } = useI18n();

  const pushToast = useCallback((message: string, type: Toast["type"] = "info") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const value = useMemo(() => ({ pushToast }), [pushToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-24 right-4 sm:right-6 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto page-enter flex items-center gap-3 rounded-xl border border-[#252D5C] bg-[#121733] px-4 py-3 shadow-2xl text-sm text-[#F5F3FF]"
          >
            {t.type === "success" && (
              <span className="h-7 w-7 rounded-lg bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              </span>
            )}
            {t.type === "error" && (
              <span className="h-7 w-7 rounded-lg bg-rose-500/15 border border-rose-500/35 flex items-center justify-center shrink-0">
                <AlertCircle className="h-4 w-4 text-rose-400" />
              </span>
            )}
            {t.type === "info" && (
              <span className="h-7 w-7 rounded-lg border bg-violet-500/15 border-violet-500/40 flex items-center justify-center shrink-0">
                <Info className="h-4 w-4 text-violet-400" />
              </span>
            )}
            <span className="flex-1 text-xs sm:text-sm font-medium leading-snug">{t.message}</span>
            <button
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              aria-label={translate("common.dismiss")}
              className="p-1 rounded-lg text-[#B8B3D1] hover:text-[#F5F3FF] hover:bg-[#192044] transition"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
