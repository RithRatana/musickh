"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { Check, AlertCircle, Info, X } from "lucide-react";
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
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  const value = useMemo(() => ({ pushToast }), [pushToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 max-w-md w-[calc(100vw-2rem)] sm:w-auto pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto page-enter flex items-center gap-2 rounded-full border backdrop-blur-md px-3.5 py-1.5 shadow-xl text-xs font-medium text-[#F5F3FF] ${
              t.type === "error"
                ? "border-rose-500/40 bg-[#1B1022]/95"
                : "border-[#A855F7]/30 bg-[#0D1124]/95"
            }`}
          >
            {t.type === "success" && (
              <Check className="h-3.5 w-3.5 text-[#C084FC] shrink-0" />
            )}
            {t.type === "error" && (
              <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
            )}
            {t.type === "info" && (
              <Info className="h-3.5 w-3.5 text-[#A78BFA] shrink-0" />
            )}
            <span className="leading-snug">{t.message}</span>
            <button
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              aria-label={translate("common.dismiss")}
              className="ml-0.5 p-0.5 rounded-full text-[#8E88AD] hover:text-[#F5F3FF] transition"
            >
              <X className="h-3 w-3" />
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
