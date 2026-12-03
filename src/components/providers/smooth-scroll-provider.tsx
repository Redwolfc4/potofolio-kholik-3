"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { useMotionEnabled } from "@/hooks/use-motion-enabled";
import { getCenteredScrollTarget, setLenisInstance } from "@/lib/smooth-scroll";

/**
 * Enables buttery-smooth inertia scrolling via Lenis when motion is enabled.
 */
export default function SmoothScrollProvider() {
  const motionEnabled = useMotionEnabled();

  useEffect(() => {
    if (!motionEnabled) {
      setLenisInstance(null);
      return;
    }

    const lenis = new Lenis({
      lerp: 0.08,
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.5,
      anchors: false,
    });
    setLenisInstance(lenis);

    const onAnchorClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const anchor = event
        .composedPath()
        .find(
          (node): node is HTMLAnchorElement =>
            node instanceof HTMLAnchorElement && Boolean(node.href) && !node.target,
        );
      if (!anchor) return;

      let targetUrl: URL;
      try {
        targetUrl = new URL(anchor.href);
      } catch {
        return;
      }

      const currentUrl = new URL(window.location.href);
      if (
        targetUrl.host !== currentUrl.host ||
        targetUrl.pathname !== currentUrl.pathname ||
        !targetUrl.hash
      ) {
        return;
      }

      const hash = decodeURIComponent(targetUrl.hash);
      if (hash === "#" || hash === "#top") {
        lenis.scrollTo(0);
        return;
      }

      const targetEl = document.getElementById(hash.slice(1));
      if (!targetEl) return;

      if (targetEl.dataset.emblaCenter === "true") {
        const focusEl = targetEl.querySelector<HTMLElement>("[data-embla-focus]");
        const { targetScrollY } = getCenteredScrollTarget(targetEl, focusEl);
        lenis.scrollTo(targetScrollY);
        return;
      }

      lenis.scrollTo(targetEl);
    };

    window.addEventListener("click", onAnchorClick);

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };

    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.removeEventListener("click", onAnchorClick);
      window.cancelAnimationFrame(rafId);
      setLenisInstance(null);
      lenis.destroy();
    };
  }, [motionEnabled]);

  return null;
}

