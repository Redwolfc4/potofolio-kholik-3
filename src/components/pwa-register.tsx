"use client";

import { useEffect } from "react";

export default function PWARegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    // Never leave a service worker active during development: Next.js dev chunks,
    // HMR, and locale reloads abort SW-intercepted fetches (NS_BINDING_ABORTED).
    if (process.env.NODE_ENV !== "production") {
      void unregisterDevSW();
      return;
    }

    const onLoad = () => {
      void registerSW();
    };

    if (document.readyState === "complete") {
      onLoad();
      return;
    }

    window.addEventListener("load", onLoad, { once: true });
    return () => window.removeEventListener("load", onLoad);
  }, []);

  return null;
}

async function unregisterDevSW() {
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));

    if ("caches" in window) {
      const cacheKeys = await caches.keys();
      await Promise.all(cacheKeys.map((key) => caches.delete(key)));
    }
  } catch {
    // Ignore cleanup failures in restricted browser contexts
  }
}

async function registerSW() {
  try {
    const registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    console.log("PWA Service Worker registered with scope:", registration.scope);
    return registration.scope;
  } catch (error) {
    console.error("PWA Service Worker registration failed:", error);
    return null;
  }
}
