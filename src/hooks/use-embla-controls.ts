"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { EmblaCarouselType } from "embla-carousel";

import { useHasMounted } from "@/hooks/use-has-mounted";
import { getCenteredScrollTarget, scrollPageTo } from "@/lib/smooth-scroll";

const CENTER_TOLERANCE_PX = 28;
const CENTER_ENGAGE_WINDOW_PX = 160;
const CENTER_SCROLL_DURATION_S = 0.45;
const MIN_VISIBLE_RATIO_FOR_LOCK = 0.25;
const WHEEL_SPEED_MULTIPLIER = 1.1;

function normalizeWheelDeltaY(event: WheelEvent): number {
  const scale =
    event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? window.innerHeight : 1;
  return event.deltaY * scale;
}

export function useEmblaControls(
  emblaApi: EmblaCarouselType | undefined,
  isMobile: boolean,
) {
  const mounted = useHasMounted();

  const prevBtnDisabled = useSyncExternalStore(
    useCallback(
      (onStoreChange) => {
        if (!emblaApi) return () => { };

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
        if (!emblaApi) return () => { };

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
    let isAutoCentering = false;
    let lastAutoCenterTarget = -1;

    const onWheel = (event: WheelEvent) => {
      // Only vertical scroll drives the horizontal carousel (ignore horizontal trackpad swipe)
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.deltaY === 0) {
        return;
      }

      const delta = normalizeWheelDeltaY(event);
      const engine = emblaApi.internalEngine();
      const { min, max } = engine.limit;
      const currentTarget = engine.target.get();

      const canMove =
        delta > 0 ? currentTarget > min + 0.5 : currentTarget < max - 0.5;
      if (!canMove) {
        isAutoCentering = false;
        return;
      }

      const { targetScrollY, remainingScrollDelta, headerHeight } =
        getCenteredScrollTarget(target, carouselBox);

      const carouselRect = carouselBox.getBoundingClientRect();
      const visibleTop = Math.max(carouselRect.top, headerHeight);
      const visibleBottom = Math.min(carouselRect.bottom, window.innerHeight);
      const visibleRatio =
        Math.max(0, visibleBottom - visibleTop) /
        Math.max(carouselRect.height, 1);

      const movingTowardCenter =
        (remainingScrollDelta > 0 && delta > 0) ||
        (remainingScrollDelta < 0 && delta < 0);

      // While approaching from outside, let normal smooth vertical scroll bring the section in
      if (
        !isAutoCentering &&
        Math.abs(remainingScrollDelta) > CENTER_TOLERANCE_PX
      ) {
        if (
          movingTowardCenter &&
          Math.abs(remainingScrollDelta) > CENTER_ENGAGE_WINDOW_PX &&
          visibleRatio < 0.55
        ) {
          return;
        }

        if (!movingTowardCenter && visibleRatio < MIN_VISIBLE_RATIO_FOR_LOCK) {
          return;
        }
      }

      event.preventDefault();
      event.stopPropagation();

      // Smoothly settle to center WITHOUT pausing horizontal scroll
      if (
        Math.abs(remainingScrollDelta) > CENTER_TOLERANCE_PX &&
        (!isAutoCentering || Math.abs(lastAutoCenterTarget - targetScrollY) > 4)
      ) {
        isAutoCentering = true;
        lastAutoCenterTarget = targetScrollY;
        scrollPageTo(targetScrollY, {
          duration: CENTER_SCROLL_DURATION_S,
          onComplete: () => {
            isAutoCentering = false;
          },
        });
      }

      // Continuous, zero-cooldown horizontal scroll using Embla's physics engine
      const nextTarget = Math.min(
        Math.max(currentTarget - delta * WHEEL_SPEED_MULTIPLIER, min),
        max,
      );
      const step = nextTarget - currentTarget;

      if (step !== 0) {
        engine.scrollTo.distance(step, false);
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false, capture: true });

    return () => {
      window.removeEventListener("wheel", onWheel, { capture: true });
    };
  }, [emblaApi, isMobile]);

  return {
    mounted,
    prevBtnDisabled,
    nextBtnDisabled,
  };
}
