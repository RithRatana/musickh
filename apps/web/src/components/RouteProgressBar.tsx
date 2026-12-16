"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Lightweight, GPU-composited top navigation progress bar.
 * - Zero external dependencies, pointer-events-none (never blocks interaction).
 * - Uses transform: scaleX() and opacity only for 60fps smoothness.
 * - Automatically respects prefers-reduced-motion via CSS.
 */
export function RouteProgressBar() {
  const pathname = usePathname() || "/";
  const normalizedPathname =
    pathname === "/kh" ? "/" : pathname.replace(/^\/kh(?=\/)/, "") || "/";
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    // Skip initial hydration paint so first load stays completely calm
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
  }, [normalizedPathname, searchParams]);

  return (
    <div
      aria-hidden="true"
      className="route-progress-track pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2.5px]"
      style={{
        opacity: visible ? 1 : 0,
        transition: "opacity 200ms ease-out",
      }}
    >
      <div
        className="h-full w-full origin-left bg-gradient-to-r from-[#B026FF] via-[#FF2BD6] to-[#B026FF]"
        style={{
          transform: `scaleX(${progress})`,
          transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      />
    </div>
  );
}
