"use client";

import { useEffect } from "react";

export function PwaRegister() {
  useEffect(() => {
    // Only register the service worker in a top-level browsing context (not inside preview iframes).
    if (window.self === window.top && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
