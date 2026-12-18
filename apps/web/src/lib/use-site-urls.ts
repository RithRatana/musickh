"use client";

import { useEffect, useState } from "react";
import { getStudioDestination, OFFICIAL_DOMAINS } from "@/lib/site-url";

function normalizeStudioPath(path: string): string {
  const safePath = path.startsWith("/") && !path.startsWith("//") ? path : "/";
  return safePath === "/" ? "/dashboard" : safePath;
}

/**
 * Returns a host-aware Studio URL that matches SSR and client hydration:
 * - Local dev: http://studio.localhost:3000{path}
 * - Production: https://studio.musickh.com{path}
 */
export function useStudioHref(path = "/"): string {
  const normalizedPath = normalizeStudioPath(path);
  const initialHref = `${OFFICIAL_DOMAINS.studio.replace(/\/$/, "")}${normalizedPath}`;
  const [href, setHref] = useState<string>(initialHref);

  useEffect(() => {
    setHref(getStudioDestination(normalizedPath));
  }, [normalizedPath]);

  return href;
}
