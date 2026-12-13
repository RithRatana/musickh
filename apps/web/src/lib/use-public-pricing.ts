"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

let cachedPricingEnabled: boolean | null = null;
let inflightRequest: Promise<boolean> | null = null;

function fetchPublicPricingFlag(): Promise<boolean> {
  if (cachedPricingEnabled !== null) {
    return Promise.resolve(cachedPricingEnabled);
  }
  if (!inflightRequest) {
    inflightRequest = apiFetch<{ enabled?: boolean }>("/public/plans")
      .then((res) => {
        const enabled = Boolean(res?.enabled);
        cachedPricingEnabled = enabled;
        return enabled;
      })
      .catch(() => {
        cachedPricingEnabled = false;
        return false;
      })
      .finally(() => {
        inflightRequest = null;
      });
  }
  return inflightRequest;
}

export function usePublicPricingEnabled(): boolean {
  const [enabled, setEnabled] = useState<boolean>(cachedPricingEnabled ?? false);

  useEffect(() => {
    let active = true;
    void fetchPublicPricingFlag().then((val) => {
      if (active) setEnabled(val);
    });
    return () => {
      active = false;
    };
  }, []);

  return enabled;
}
