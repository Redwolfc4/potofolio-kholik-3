"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { useMotionEnabled } from "@/hooks/use-motion-enabled";

/**
 * Enables buttery-smooth inertia scrolling via Lenis when motion is enabled.
 */
export default function SmoothScrollProvider() {
  const motionEnabled = useMotionEnabled();

  useEffect(() => {
    if (!motionEnabled) return;

    const lenis = new Lenis({
      lerp: 0.08,
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.5,
      anchors: true,
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };

    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [motionEnabled]);

  return null;
}

