"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { useHasMounted } from "@/hooks/use-has-mounted";
import { cn } from "@/lib/utils";

export const DEFAULT_SKELETON_TIMEOUT_MS = 8000;

const skeletonVariants = cva(
  "skeleton-shimmer block shrink-0 bg-muted/80 select-none",
  {
    variants: {
      variant: {
        default: "rounded-md",
        text: "h-4 w-full rounded-md",
        title: "h-8 w-64 rounded-lg",
        pill: "h-6 w-24 rounded-full",
        circle: "rounded-full",
        card: "rounded-2xl border border-border/50",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export type SkeletonProps = React.ComponentProps<"div"> &
  VariantProps<typeof skeletonVariants>;

/**
 * Default reusable Skeleton loading primitive styled to match the portfolio theme.
 */
function Skeleton({ className, variant = "default", ...props }: SkeletonProps) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn(skeletonVariants({ variant, className }))}
      {...props}
    />
  );
}

/**
 * Tracks whether a loading state has exceeded `timeoutMs`.
 * Resets automatically when `isLoading` turns false.
 */
export function useSkeletonTimeout(
  isLoading: boolean,
  timeoutMs: number = DEFAULT_SKELETON_TIMEOUT_MS,
): boolean {
  const [timedOut, setTimedOut] = React.useState(false);

  React.useEffect(() => {
    if (!isLoading) {
      setTimedOut(false);
      return;
    }

    if (timeoutMs <= 0) {
      setTimedOut(true);
      return;
    }

    const timer = window.setTimeout(() => {
      setTimedOut(true);
    }, timeoutMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [isLoading, timeoutMs]);

  return timedOut;
}

/**
 * Tracks initial page hydration + `window.load` readiness with timeout fallback.
 */
export function usePageLoadReady(
  timeoutMs: number = DEFAULT_SKELETON_TIMEOUT_MS,
): boolean {
  const mounted = useHasMounted();
  const [isReady, setIsReady] = React.useState(false);

  React.useEffect(() => {
    if (!mounted || isReady) return;

    let timerId: number | null = null;
    let rafId: number | null = null;

    const markReady = () => {
      timerId = window.setTimeout(() => {
        rafId = window.requestAnimationFrame(() => {
          setIsReady(true);
        });
      }, 250);
    };

    if (document.readyState === "complete") {
      markReady();
    } else {
      window.addEventListener("load", markReady, { once: true });
    }

    return () => {
      window.removeEventListener("load", markReady);
      if (timerId !== null) window.clearTimeout(timerId);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [mounted, isReady]);

  const timedOut = useSkeletonTimeout(mounted && !isReady, timeoutMs);

  return mounted && (isReady || timedOut);
}

/**
 * Per-component skeleton readiness hook.
 * Shows skeleton until page is ready (and in view when `revealOnView` is true),
 * falling back automatically to the default component after `timeoutMs`.
 */
export function useSectionReady<T extends HTMLElement = HTMLElement>({
  revealOnView = true,
  timeoutMs = DEFAULT_SKELETON_TIMEOUT_MS,
}: {
  revealOnView?: boolean;
  timeoutMs?: number;
} = {}) {
  const pageReady = usePageLoadReady(timeoutMs);
  const [inView, setInView] = React.useState(!revealOnView);
  const [settled, setSettled] = React.useState(!revealOnView);
  const ref = React.useRef<T | null>(null);

  React.useEffect(() => {
    if (!revealOnView || inView) return;

    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    // If the user already jumped past or into this section, mark it in view right away
    if (node.getBoundingClientRect().top <= window.innerHeight + 150) {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "150px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [revealOnView, inView]);

  React.useEffect(() => {
    if (!revealOnView || !inView || settled) return;

    const timer = window.setTimeout(() => {
      setSettled(true);
    }, 250);

    return () => window.clearTimeout(timer);
  }, [revealOnView, inView, settled]);

  const timedOut = useSkeletonTimeout(revealOnView && inView && !settled, timeoutMs);
  const ready = revealOnView ? pageReady && inView && (settled || timedOut) : pageReady;

  return { ref, ready };
}

export interface SkeletonTimeoutGateProps {
  isLoading: boolean;
  timeoutMs?: number;
  skeleton?: React.ReactNode;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Renders `skeleton` while `isLoading` is true; if loading exceeds `timeoutMs`,
 * falls back to `fallback` (or `children` as default).
 */
export function SkeletonTimeoutGate({
  isLoading,
  timeoutMs = DEFAULT_SKELETON_TIMEOUT_MS,
  skeleton,
  fallback,
  children,
}: SkeletonTimeoutGateProps) {
  const timedOut = useSkeletonTimeout(isLoading, timeoutMs);

  if (!isLoading) {
    return <>{children}</>;
  }

  if (timedOut) {
    return <>{fallback ?? children}</>;
  }

  return <>{skeleton ?? <Skeleton className="h-24 w-full" />}</>;
}

export { Skeleton, skeletonVariants };
export default Skeleton;
