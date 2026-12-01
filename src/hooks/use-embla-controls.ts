"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { EmblaCarouselType } from "embla-carousel";

import { useHasMounted } from "@/hooks/use-has-mounted";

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
    if (isMobile || !emblaApi) return;

    const viewport = emblaApi.rootNode();
    const target = viewport.closest("section") ?? viewport.parentElement;
    if (!target) return;

    let isScrolling = false;
    let resetTimer: ReturnType<typeof setTimeout> | null = null;

    const onWheel = (event: WheelEvent) => {
      const isHorizontalScroll = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const delta = isHorizontalScroll ? event.deltaX : event.deltaY;
      if (delta === 0) return;

      const canMove = delta > 0 ? emblaApi.canScrollNext() : emblaApi.canScrollPrev();
      if (!canMove) return;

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
      }, 260);
    };

    target.addEventListener("wheel", onWheel, { passive: false, capture: true });

    return () => {
      target.removeEventListener("wheel", onWheel, { capture: true });
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, [emblaApi, isMobile]);

  return {
    mounted,
    prevBtnDisabled,
    nextBtnDisabled,
  };
}
