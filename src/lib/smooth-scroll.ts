import type Lenis from "lenis";

let activeLenis: Lenis | null = null;

export function setLenisInstance(instance: Lenis | null) {
  activeLenis = instance;
}

export function getHeaderHeight(): number {
  if (typeof document === "undefined") return 0;
  const header = document.querySelector("header");
  return header ? header.getBoundingClientRect().height : 0;
}

/**
 * Computes the vertical scroll position that centers the carousel section
 * (or its cards container on shorter viewports) inside the usable area below the sticky header.
 */
export function getCenteredScrollTarget(
  section: HTMLElement,
  focusElement?: HTMLElement | null,
) {
  const headerHeight = getHeaderHeight();
  const usableHeight = Math.max(window.innerHeight - headerHeight, 1);
  const usableCenterY = headerHeight + usableHeight / 2;

  const sectionRect = section.getBoundingClientRect();
  const focusRect =
    sectionRect.height <= usableHeight || !focusElement
      ? sectionRect
      : focusElement.getBoundingClientRect();

  const focusCenterY = focusRect.top + focusRect.height / 2;
  const offsetFromCenter = focusCenterY - usableCenterY;
  const maxScrollY = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight,
  );
  const currentScrollY = window.scrollY;
  const targetScrollY = Math.min(
    Math.max(0, currentScrollY + offsetFromCenter),
    maxScrollY,
  );

  return {
    targetScrollY,
    remainingScrollDelta: targetScrollY - currentScrollY,
    headerHeight,
    usableHeight,
  };
}

export function scrollPageTo(
  top: number,
  options?: { duration?: number; onComplete?: () => void },
) {
  if (activeLenis) {
    activeLenis.scrollTo(top, {
      duration: options?.duration ?? 0.75,
      easing: (t) => 1 - Math.pow(1 - t, 3),
      onComplete: options?.onComplete,
    });
    return;
  }

  window.scrollTo({
    top,
    behavior: "auto",
  });
  options?.onComplete?.();
}

