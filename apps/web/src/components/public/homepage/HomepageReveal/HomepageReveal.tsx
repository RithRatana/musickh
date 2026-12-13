"use client";

import React, { useEffect, useRef, useState } from "react";
import styles from "./HomepageReveal.module.css";

export function HomepageReveal({
  children,
  immediate = false,
}: {
  children: React.ReactNode;
  immediate?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(immediate);

  useEffect(() => {
    if (immediate) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [immediate]);

  return (
    <div
      ref={ref}
      data-reveal={visible ? "visible" : "hidden"}
      className={visible ? styles.visible : styles.hidden}
    >
      {children}
    </div>
  );
}
