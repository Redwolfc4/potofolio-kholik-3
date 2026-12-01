"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { EmblaCarouselType } from "embla-carousel";

import { useHasMounted } from "@/hooks/use-has-mounted";
import { getCenteredScrollTarget, scrollPageTo } from "@/lib/smooth-scroll";

const CENTER_TOLERANCE_PX = 24;
const CENTER_APPROACH_WINDOW_PX = 80;
const CENTER_OVERSHOOT_WINDOW_PX = 180;
const CENTER_SCROLL_DURATION_S = 0.75;
const CENTER_FALLBACK_MS = 900;
const POST_CENTER_COOLDOWN_MS = 120;
const HORIZONTAL_STEP_COOLDOWN_MS = 260;
const MIN_VISIBLE_RATIO_FOR_RECENTER = 0.4;

export function useEmblaControls(
  emblaApi: EmblaCarouselType | undefined,
  isMobile: boolean,
) {
  const mounted = useHasMounted();

  const prevBtnDisabled = useSyncExternalStore(
    useCallback(
      (onStoreChange) => {
        if (!emblaApi) return () => {};

        emblaApi.on("select", onStoreChange);
        emblaApi.on("reInit", onStoreChange);

        return () => {
          emblaApi.off("select", onStoreChange);
          emblaApi.off("reInit", onStoreChange);
        };
      },
      [emblaApi],
    ),
    () => (emblaApi ? !emblaApi.canScrollPrev() : true),
    () => true,
  );

  const nextBtnDisabled = useSyncExternalStore(
    useCallback(
      (onStoreChange) => {
        if (!emblaApi) return () => {};

        emblaApi.on("select", onStoreChange);
        emblaApi.on("reInit", onStoreChange);

        return () => {
          emblaApi.off("select", onStoreChange);
          emblaApi.off("reInit", onStoreChange);
        };
      },
      [emblaApi],
    ),
    () => (emblaApi ? !emblaApi.canScrollNext() : true),
    () => true,
  );

  useEffect(() => {
    if (!emblaApi) return;

    const viewport = emblaApi.rootNode();
    const target = viewport.closest("section") ?? viewport.parentElement;
    if (!target) return;

    const carouselBox = viewport.parentElement ?? viewport;
    target.dataset.emblaCenter = "true";
    carouselBox.dataset.emblaFocus = "true";

    return () => {
      delete target.dataset.emblaCenter;
      delete carouselBox.dataset.emblaFocus;
    };
  }, [emblaApi]);

  useEffect(() => {
    if (isMobile || !emblaApi) return;

    const viewport = emblaApi.rootNode();
    const target = viewport.closest("section") ?? viewport.parentElement;
    if (!target) return;

    const carouselBox = viewport.parentElement ?? viewport;
    let isScrolling = false;
    let isCentering = false;
    let centerCooldownUntil = 0;
    let resetTimer: ReturnType<typeof setTimeout> | null = null;
    let centerFallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const finishCentering = () => {
      if (!isCentering) return;
      isCentering = false;
      centerCooldownUntil = performance.now() + POST_CENTER_COOLDOWN_MS;
      if (centerFallbackTimer) {
        clearTimeout(centerFallbackTimer);
        centerFallbackTimer = null;
      }
    };

    const onWheel = (event: WheelEvent) => {
      const isHorizontalScroll = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const delta = isHorizontalScroll ? event.deltaX : event.deltaY;
      if (delta === 0) return;

      const canMove = delta > 0 ? emblaApi.canScrollNext() : emblaApi.canScrollPrev();
      if (!canMove) return;

      if (!isHorizontalScroll) {
        if (isCentering || performance.now() < centerCooldownUntil) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }

        const { targetScrollY, remainingScrollDelta, headerHeight } =
          getCenteredScrollTarget(target, carouselBox);

        if (Math.abs(remainingScrollDelta) > CENTER_TOLERANCE_PX) {
          const carouselRect = carouselBox.getBoundingClientRect();
          const visibleTop = Math.max(carouselRect.top, headerHeight);
          const visibleBottom = Math.min(carouselRect.bottom, window.innerHeight);
          const visibleRatio =
            Math.max(0, visibleBottom - visibleTop) /
            Math.max(carouselRect.height, 1);

          const movingTowardCenter =
            (remainingScrollDelta > 0 && delta > 0) ||
            (remainingScrollDelta < 0 && delta < 0);

          // Let the user scroll naturally and smoothly until the carousel reaches
          // the center band instead of snapping immediately from far away.
          if (
            movingTowardCenter &&
            Math.abs(remainingScrollDelta) > CENTER_APPROACH_WINDOW_PX
          ) {
            return;
          }

          // If the carousel is already scrolled past center and mostly out of view
          // (or far past the overshoot window), let vertical scrolling pass through.
          if (
            !movingTowardCenter &&
            (visibleRatio < MIN_VISIBLE_RATIO_FOR_RECENTER ||
              Math.abs(remainingScrollDelta) > CENTER_OVERSHOOT_WINDOW_PX)
          ) {
            return;
          }

          event.preventDefault();
          event.stopPropagation();

          isCentering = true;
          centerFallbackTimer = setTimeout(finishCentering, CENTER_FALLBACK_MS);
          scrollPageTo(targetScrollY, {
            duration: CENTER_SCROLL_DURATION_S,
            onComplete: finishCentering,
          });
          return;
        }
      }

      // Block vertical/Lenis page scroll across the whole section until carousel reaches its edge
      event.preventDefault();
      event.stopPropagation();

      if (isScrolling || Math.abs(delta) <= 4) return;

      isScrolling = true;
      if (delta > 0) {
        emblaApi.scrollNext();
      } else {
        emblaApi.scrollPrev();
      }

      resetTimer = setTimeout(() => {
        isScrolling = false;
      }, HORIZONTAL_STEP_COOLDOWN_MS);
    };

    target.addEventListener("wheel", onWheel, { passive: false, capture: true });

    return () => {
      target.removeEventListener("wheel", onWheel, { capture: true });
      if (resetTimer) clearTimeout(resetTimer);
      if (centerFallbackTimer) clearTimeout(centerFallbackTimer);
    };
  }, [emblaApi, isMobile]);

  return {
    mounted,
    prevBtnDisabled,
    nextBtnDisabled,
  };
}
