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
const TOUCH_SPEED_MULTIPLIER = 1.4;
const TOUCH_AXIS_LOCK_THRESHOLD_PX = 6;

function normalizeWheelDeltaY(event: WheelEvent): number {
  const scale =
    event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? window.innerHeight : 1;
  return event.deltaY * scale;
}

export function useEmblaControls(
  emblaApi: EmblaCarouselType | undefined,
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
    if (!emblaApi) return;

    const viewport = emblaApi.rootNode();
    const target = viewport.closest("section") ?? viewport.parentElement;
    if (!target) return;

    const carouselBox = viewport.parentElement ?? viewport;
    let isAutoCentering = false;
    let lastAutoCenterTarget = -1;

    let touchStartX: number | null = null;
    let touchStartY: number | null = null;
    let lastTouchY: number | null = null;
    let touchAxis: "x" | "y" | null = null;

    const handleVerticalDelta = (
      delta: number,
      event: Event,
      speedMultiplier: number,
    ): boolean => {
      const engine = emblaApi.internalEngine();
      const { min, max } = engine.limit;
      const currentTarget = engine.target.get();

      const canMove =
        delta > 0 ? currentTarget > min + 0.5 : currentTarget < max - 0.5;
      if (!canMove) {
        isAutoCentering = false;
        return false;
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
          return false;
        }

        if (!movingTowardCenter && visibleRatio < MIN_VISIBLE_RATIO_FOR_LOCK) {
          return false;
        }
      }

      if (event.cancelable) {
        event.preventDefault();
      }
      event.stopPropagation();
      (
        event as Event & { lenisStopPropagation?: boolean }
      ).lenisStopPropagation = true;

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
        Math.max(currentTarget - delta * speedMultiplier, min),
        max,
      );
      const step = nextTarget - currentTarget;

      if (step !== 0) {
        engine.scrollTo.distance(step, false);
      }

      return true;
    };

    const onWheel = (event: WheelEvent) => {
      // Only vertical scroll drives the horizontal carousel (ignore horizontal trackpad swipe)
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.deltaY === 0) {
        return;
      }

      handleVerticalDelta(
        normalizeWheelDeltaY(event),
        event,
        WHEEL_SPEED_MULTIPLIER,
      );
    };

    const resetTouch = () => {
      touchStartX = null;
      touchStartY = null;
      lastTouchY = null;
      touchAxis = null;
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        resetTouch();
        return;
      }

      const touch = event.touches[0];
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
      lastTouchY = touch.clientY;
      touchAxis = null;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (
        event.touches.length !== 1 ||
        touchStartX === null ||
        touchStartY === null ||
        lastTouchY === null
      ) {
        return;
      }

      const touch = event.touches[0];
      if (touchAxis === null) {
        const totalDx = touch.clientX - touchStartX;
        const totalDy = touch.clientY - touchStartY;
        if (
          Math.abs(totalDx) < TOUCH_AXIS_LOCK_THRESHOLD_PX &&
          Math.abs(totalDy) < TOUCH_AXIS_LOCK_THRESHOLD_PX
        ) {
          return;
        }
        touchAxis = Math.abs(totalDx) > Math.abs(totalDy) ? "x" : "y";
      }

      // Let Embla handle native horizontal touch drag
      if (touchAxis === "x") {
        return;
      }

      const delta = lastTouchY - touch.clientY;
      lastTouchY = touch.clientY;
      if (delta === 0) {
        return;
      }

      handleVerticalDelta(delta, event, TOUCH_SPEED_MULTIPLIER);
    };

    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    window.addEventListener("touchstart", onTouchStart, {
      passive: true,
      capture: true,
    });
    window.addEventListener("touchmove", onTouchMove, {
      passive: false,
      capture: true,
    });
    window.addEventListener("touchend", resetTouch, { capture: true });
    window.addEventListener("touchcancel", resetTouch, { capture: true });

    return () => {
      window.removeEventListener("wheel", onWheel, { capture: true });
      window.removeEventListener("touchstart", onTouchStart, { capture: true });
      window.removeEventListener("touchmove", onTouchMove, { capture: true });
      window.removeEventListener("touchend", resetTouch, { capture: true });
      window.removeEventListener("touchcancel", resetTouch, { capture: true });
    };
  }, [emblaApi]);

  return {
    mounted,
    prevBtnDisabled,
    nextBtnDisabled,
  };
}
