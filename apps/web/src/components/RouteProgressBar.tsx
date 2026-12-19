"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

interface RouteProgressBarProps {
  /** Optional controlled optimistic pending state (starts bar immediately on pointerDown/click). */
  active?: boolean;
  variant?: "studio" | "admin";
}

/**
 * Lightweight, GPU-composited top navigation progress bar.
 * - Zero external dependencies, pointer-events-none (never blocks interaction).
 * - Starts immediately when `active` is true (optimistic click-to-respond <16ms),
 *   and also animates on pathname/searchParams transitions when uncontrolled.
 */
export function RouteProgressBar({ active, variant = "studio" }: RouteProgressBarProps = {}) {
  const pathname = usePathname() || "/";
  const normalizedPathname =
    pathname === "/kh" ? "/" : pathname.replace(/^\/kh(?=\/)/, "") || "/";
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(false);

  // Uncontrolled mode (global RootLayout): animate on route transitions
  useEffect(() => {
    if (typeof active === "boolean") return;
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }

    setVisible(true);
    setProgress(0.35);

    const t1 = setTimeout(() => setProgress(0.85), 90);
    const t2 = setTimeout(() => setProgress(1), 190);
    const t3 = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 360);

    timerRef.current = t3;
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [active, normalizedPathname, searchParams]);

  // Controlled optimistic mode (AppShell / AdminShell): start immediately on pointerDown/click
  const isControlled = typeof active === "boolean";
  const showBar = isControlled ? active : visible;
  const barGradient =
    variant === "admin"
      ? "from-emerald-400 via-sky-400 to-violet-500"
      : "from-[#B026FF] via-[#FF2BD6] to-[#B026FF]";

  if (isControlled && !showBar) return null;

  return (
    <div
      aria-hidden="true"
      className="route-progress-track pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2.5px]"
      style={{
        opacity: showBar ? 1 : 0,
        transition: "opacity 180ms ease-out",
      }}
    >
      <div
        className={`h-full w-full origin-left bg-gradient-to-r ${barGradient} ${
          isControlled ? "route-progress-bar" : ""
        }`}
        style={
          isControlled
            ? undefined
            : {
                transform: `scaleX(${progress})`,
                transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
              }
        }
      />
    </div>
  );
}
