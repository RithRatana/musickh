"use client";

import React from "react";
import styles from "./HomepageReveal.module.css";

export function HomepageReveal({
  children,
}: {
  children: React.ReactNode;
  immediate?: boolean;
}) {
  return (
    <div data-reveal="visible" data-cascade-group="1" className={styles.visible}>
      {children}
    </div>
  );
}
