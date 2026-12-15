"use client";

import React, { useEffect } from "react";
import { usePathname } from "next/navigation";

const CASCADE_DURATION_MS = 850;
const CASCADE_STAGGER_MS = 110;
const CASCADE_MAX_STAGGER_INDEX = 14;
const CASCADE_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";
const CASCADE_DISTANCE_PX = -24;

// Snappier, silkier timings for Studio workspace
const STUDIO_CASCADE_DURATION_MS = 340;
const STUDIO_CASCADE_STAGGER_MS = 38;
const STUDIO_CASCADE_MAX_STAGGER_INDEX = 8;
const STUDIO_CASCADE_DISTANCE_PX = -12;

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEMPLATE",
  "SVG",
  "PATH",
  "BR",
  "HR",
]);

const CONTAINER_TAGS = new Set(["MAIN", "SECTION", "HEADER", "FOOTER", "NAV", "ASIDE"]);

function isExcludedElement(el: HTMLElement): boolean {
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.getAttribute("aria-hidden") === "true") return true;
  if (el.hasAttribute("data-no-cascade")) return true;
  if (
    el.closest(
      '[role="dialog"], [aria-modal="true"], .modal-backdrop, [data-no-cascade]'
    )
  ) {
    return true;
  }
  if (
    el.classList.contains("animate-spin") ||
    el.classList.contains("animate-pulse") ||
    el.classList.contains("animate-ping")
  ) {
    return true;
  }
  return false;
}

function isPureLayoutWrapper(el: HTMLElement): boolean {
  if (CONTAINER_TAGS.has(el.tagName)) return true;
  if (el.hasAttribute("data-reveal") || el.hasAttribute("data-cascade-group")) {
    return true;
  }

  const cls = typeof el.className === "string" ? el.className : "";
  if (
    /\b(grid|space-y-|cascade-drop|cascade-children|section-stack|site-container|public-shell-layout|admin-cascade-root|studio-shell-layout|auth-shell-layout)\b/.test(
      cls
    )
  ) {
    return true;
  }

  // CSS-module grids / stacks / containers
  if (/grid|stack|container|shell|wrapper|columns|linksGrid/i.test(cls)) {
    return true;
  }

  // Any wrapper that contains semantic sections, articles, or nested grids
  const childElements = Array.from(el.children).filter(
    (c): c is HTMLElement => c instanceof HTMLElement && !isExcludedElement(c)
  );
  if (childElements.length >= 2) {
    const hasBlockStructure = childElements.some(
      (c) =>
        CONTAINER_TAGS.has(c.tagName) ||
        c.tagName === "ARTICLE" ||
        c.tagName === "FORM" ||
        c.hasAttribute("data-reveal") ||
        (typeof c.className === "string" &&
          /\b(grid|space-y-|admin-panel|studio-panel|site-card)\b/.test(c.className))
    );
    if (hasBlockStructure) return true;
  }

  return false;
}

function isLeafCardOrVisual(el: HTMLElement): boolean {
  if (
    el.tagName === "ARTICLE" ||
    el.tagName === "FORM" ||
    el.tagName === "TABLE" ||
    el.tagName === "H1" ||
    el.tagName === "H2" ||
    el.tagName === "H3" ||
    el.tagName === "P" ||
    el.tagName === "A" ||
    el.tagName === "BUTTON"
  ) {
    return true;
  }

  const cls = typeof el.className === "string" ? el.className : "";
  if (
    /\b(admin-panel|studio-panel|site-card|eyebrow|ctaRow|visualCard|pillGrid)\b/.test(
      cls
    ) ||
    /visualCard|card|panel|kpi|banner/i.test(cls)
  ) {
    return true;
  }

  return false;
}

function collectCascadeTargets(
  node: HTMLElement,
  out: HTMLElement[],
  depth = 0
): void {
  if (depth > 10 || isExcludedElement(node)) return;

  const style = window.getComputedStyle(node);
  if (style.display === "none" || style.visibility === "hidden") return;

  const isFixedOrSticky =
    style.position === "fixed" || style.position === "sticky";

  // Never animate a fixed/sticky container itself; only recurse into its children
  if (!isFixedOrSticky && !isPureLayoutWrapper(node)) {
    const rect = node.getBoundingClientRect();
    if (rect.height >= 16 && rect.width >= 24) {
      if (isLeafCardOrVisual(node) || depth >= 2) {
        out.push(node);
        return;
      }
    }
  }

  const children = Array.from(node.children);
  for (const child of children) {
    if (child instanceof HTMLElement) {
      collectCascadeTargets(child, out, depth + 1);
    }
  }
}

function playDropAnimation(
  el: HTMLElement,
  delayMs: number,
  heldAnimations: Map<HTMLElement, Animation>,
  durationMs: number = CASCADE_DURATION_MS,
  distancePx: number = CASCADE_DISTANCE_PX
): void {
  const held = heldAnimations.get(el);
  if (held) {
    held.cancel();
    heldAnimations.delete(el);
  }

  if (typeof el.animate !== "function") return;

  try {
    el.animate(
      [
        {
          opacity: 0,
          transform: `translate3d(0, ${distancePx}px, 0)`,
        },
        {
          opacity: 1,
          transform: "translate3d(0, 0, 0)",
        },
      ],
      {
        duration: durationMs,
        delay: delayMs,
        easing: CASCADE_EASING,
        fill: "backwards",
      }
    );
  } catch {
    // Ignore unsupported animation errors
  }
}

function sortByVisualPosition(elements: HTMLElement[]): HTMLElement[] {
  return [...elements].sort((a, b) => {
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    const rowDiff = Math.round(ra.top / 16) - Math.round(rb.top / 16);
    if (rowDiff !== 0) return rowDiff;
    return ra.left - rb.left;
  });
}

export function CascadeMotionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "/";
  const normalizedPathname =
    pathname === "/kh" ? "/" : pathname.replace(/^\/kh(?=\/)/, "") || "/";

  useEffect(() => {
    if (typeof window === "undefined") return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    // Admin Console uses pure React with zero animations
    const isAdminRoute =
      normalizedPathname === "/admin" ||
      normalizedPathname.startsWith("/admin/") ||
      window.location.hostname.toLowerCase().startsWith("admin.");
    if (isAdminRoute || document.querySelector('[data-admin-shell="true"]')) {
      return;
    }

    const isStudio =
      window.location.hostname.toLowerCase().startsWith("studio.") ||
      Boolean(document.querySelector(".app-shell-layout, .studio-shell-layout"));
    const durationMs = isStudio ? STUDIO_CASCADE_DURATION_MS : CASCADE_DURATION_MS;
    const staggerMs = isStudio ? STUDIO_CASCADE_STAGGER_MS : CASCADE_STAGGER_MS;
    const maxStaggerIndex = isStudio ? STUDIO_CASCADE_MAX_STAGGER_INDEX : CASCADE_MAX_STAGGER_INDEX;
    const distancePx = isStudio ? STUDIO_CASCADE_DISTANCE_PX : CASCADE_DISTANCE_PX;
    const initDelayMs = isStudio ? 16 : 60;

    const managedElements = new WeakSet<HTMLElement>();
    const heldAnimations = new Map<HTMLElement, Animation>();
    const pendingBatch = new Set<HTMLElement>();
    let batchRafId: number | null = null;
    let scanRafId: number | null = null;
    let initTimerId: number | null = null;

    const flushBatch = () => {
      batchRafId = null;
      if (pendingBatch.size === 0) return;
      const items = sortByVisualPosition(Array.from(pendingBatch));
      pendingBatch.clear();

      items.forEach((el, index) => {
        const delay = Math.min(index, maxStaggerIndex) * staggerMs;
        playDropAnimation(el, delay, heldAnimations, durationMs, distancePx);
      });
    };

    const queueForReveal = (el: HTMLElement) => {
      pendingBatch.add(el);
      if (batchRafId === null) {
        batchRafId = window.requestAnimationFrame(flushBatch);
      }
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries, obs) => {
              for (const entry of entries) {
                if (entry.isIntersecting && entry.target instanceof HTMLElement) {
                  obs.unobserve(entry.target);
                  queueForReveal(entry.target);
                }
              }
            },
            {
              threshold: 0.04,
              rootMargin: "0px 0px -16px 0px",
            }
          )
        : null;

    const scanAndAttach = () => {
      scanRafId = null;
      const roots = document.querySelectorAll<HTMLElement>(
        "header, main, footer, aside, .public-shell-layout, .studio-shell-layout, .auth-shell-layout"
      );
      const discovered: HTMLElement[] = [];
      const seen = new Set<HTMLElement>();

      const scanRoots =
        roots.length > 0 ? Array.from(roots) : [document.body];

      for (const root of scanRoots) {
        if (
          isExcludedElement(root) ||
          root.closest('[data-admin-shell="true"], .admin-cascade-root')
        ) {
          continue;
        }
        const targets: HTMLElement[] = [];
        collectCascadeTargets(root, targets, 0);
        for (const t of targets) {
          if (!seen.has(t) && !managedElements.has(t)) {
            seen.add(t);
            discovered.push(t);
          }
        }
      }

      if (discovered.length === 0) return;

      const viewportHeight = window.innerHeight || 900;
      const immediateItems: HTMLElement[] = [];

      for (const el of discovered) {
        managedElements.add(el);
        const rect = el.getBoundingClientRect();
        const isInOrAboveViewport =
          rect.top < viewportHeight * 0.96 && rect.bottom > -40;

        if (isInOrAboveViewport || !observer) {
          immediateItems.push(el);
        } else {
          if (typeof el.animate === "function") {
            const holdAnim = el.animate([{ opacity: 0 }, { opacity: 0 }], {
              duration: 1,
              fill: "both",
            });
            holdAnim.pause();
            heldAnimations.set(el, holdAnim);
          }
          observer.observe(el);
        }
      }

      if (immediateItems.length > 0) {
        const sorted = sortByVisualPosition(immediateItems);
        sorted.forEach((el, index) => {
          const delay = Math.min(index, maxStaggerIndex) * staggerMs;
          playDropAnimation(el, delay, heldAnimations, durationMs, distancePx);
        });
      }
    };

    const scheduleScan = () => {
      if (scanRafId !== null) return;
      scanRafId = window.requestAnimationFrame(scanAndAttach);
    };

    const mutationObserver = new MutationObserver((mutations) => {
      if (document.documentElement.classList.contains("locale-no-anim")) {
        return;
      }
      for (const m of mutations) {
        if (m.addedNodes.length > 0) {
          scheduleScan();
          break;
        }
      }
    });

    // Wait briefly for Next.js streaming/Suspense hydration to settle before scanning
    initTimerId = window.setTimeout(() => {
      scheduleScan();

      // Watch for dynamically mounted components (async data, tabs, Suspense)
      mutationObserver.observe(document.body, {
        childList: true,
        subtree: true,
      });
    }, initDelayMs);

    return () => {
      if (initTimerId !== null) window.clearTimeout(initTimerId);
      if (batchRafId !== null) window.cancelAnimationFrame(batchRafId);
      if (scanRafId !== null) window.cancelAnimationFrame(scanRafId);
      observer?.disconnect();
      mutationObserver.disconnect();
      // Ensure no element stays hidden if effect cleans up mid-scroll
      heldAnimations.forEach((anim) => anim.cancel());
      heldAnimations.clear();
    };
  }, [normalizedPathname]);

  return <>{children}</>;
}
