"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image, { type ImageProps } from "next/image";

import { DEFAULT_SKELETON_TIMEOUT_MS, Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type ImageWithFallbackProps = Omit<ImageProps, "src" | "alt"> & {
  src: string;
  alt: string;
  fallbackSrc: string;
  loadTimeoutMs?: number;
  showSkeleton?: boolean;
  skeletonClassName?: string;
};

const UNOPTIMIZED_REMOTE_HOSTS = new Set([
  "media.licdn.com",
  "cdn.jsdelivr.net",
  "i.ibb.co.com",
]);

function isRemoteImage(src: string) {
  return src.startsWith("http://") || src.startsWith("https://");
}

function shouldBypassImageOptimization(src: string) {
  if (!isRemoteImage(src)) {
    return false;
  }

  try {
    return UNOPTIMIZED_REMOTE_HOSTS.has(new URL(src).hostname);
  } catch {
    return true;
  }
}

export default function ImageWithFallback({
  src,
  alt,
  fallbackSrc,
  loadTimeoutMs = DEFAULT_SKELETON_TIMEOUT_MS,
  showSkeleton = true,
  skeletonClassName,
  onLoad,
  onError,
  className,
  ...props
}: ImageWithFallbackProps) {
  const normalizedSrc = src || fallbackSrc;
  const eagerLoad = Boolean(props.priority) || props.loading === "eager";

  const [shouldLoad, setShouldLoad] = useState(eagerLoad);
  const [currentSrc, setCurrentSrc] = useState(normalizedSrc);
  const [loaded, setLoaded] = useState(false);

  const containerRef = useRef<HTMLSpanElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setCurrentSrc(normalizedSrc);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [normalizedSrc]);

  // True lazy loading: defer image mounting and timeout countdown until near viewport
  useEffect(() => {
    if (shouldLoad || eagerLoad) {
      return;
    }

    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "250px 400px" },
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [shouldLoad, eagerLoad]);

  // Timeout only starts after the image actually enters view and begins loading
  useEffect(() => {
    if (!shouldLoad || loaded || currentSrc === fallbackSrc || loadTimeoutMs <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setCurrentSrc(fallbackSrc);
    }, loadTimeoutMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [shouldLoad, loaded, currentSrc, fallbackSrc, loadTimeoutMs]);

  const handleRef = useCallback((node: HTMLImageElement | null) => {
    imgRef.current = node;
    if (node && node.complete && node.naturalWidth > 0) {
      setLoaded(true);
    }
  }, []);

  const isSkeletonVisible = showSkeleton && (!shouldLoad || !loaded);
  const fillsParent = Boolean(props.fill) || /\b(w-full|h-full)\b/.test(className ?? "");

  const placeholderSize =
    !shouldLoad &&
    !fillsParent &&
    typeof props.width === "number" &&
    typeof props.height === "number"
      ? { width: props.width, height: props.height }
      : undefined;

  return (
    <span
      ref={containerRef}
      style={placeholderSize}
      className={cn(
        "relative overflow-hidden rounded-[inherit]",
        fillsParent
          ? "block h-full w-full"
          : "inline-flex shrink-0 items-center justify-center",
      )}
    >
      {isSkeletonVisible && (
        <Skeleton
          className={cn(
            "pointer-events-none absolute inset-0 z-10 h-full w-full rounded-[inherit] bg-muted",
            skeletonClassName,
          )}
        />
      )}
      {shouldLoad && (
        <Image
          {...props}
          ref={handleRef}
          src={currentSrc}
          alt={alt}
          className={className}
          unoptimized={props.unoptimized ?? shouldBypassImageOptimization(currentSrc)}
          loading={props.priority ? undefined : "eager"}
          onLoad={(event) => {
            setLoaded(true);
            onLoad?.(event);
          }}
          onError={(event) => {
            if (currentSrc !== fallbackSrc) {
              setCurrentSrc(fallbackSrc);
            } else {
              setLoaded(true);
            }

            onError?.(event);
          }}
        />
      )}
    </span>
  );
}
