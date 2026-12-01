"use client";

import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

import { useHasMounted } from "@/hooks/use-has-mounted";
import { useIsMobile } from "@/hooks/use-is-mobile";

interface BirdInstance {
  id: number;
  direction: "ltr" | "rtl";
  startY: number;
  midY: number;
  endY: number;
  duration: number;
  delay: number;
  scale: number;
  opacity: number;
  flapDuration: number;
  bobDuration: number;
}

type BirdStyle = CSSProperties & Record<`--${string}`, string | number>;

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export default function FlyingBirds() {
  const hasMounted = useHasMounted();
  const prefersReducedMotion = useReducedMotion();
  const isMobile = useIsMobile();
  const [birds, setBirds] = useState<BirdInstance[]>([]);
  const nextIdRef = useRef(1);

  const enabled = hasMounted && !prefersReducedMotion;

  useEffect(() => {
    if (!enabled) {
      setBirds([]);
      return;
    }

    let spawnTimer: ReturnType<typeof setTimeout> | null = null;
    let isCancelled = false;

    const maxActiveBirds = isMobile ? 3 : 5;

    const spawnFlock = () => {
      if (isCancelled) return;

      const flockSize = Math.random() < 0.35 ? (isMobile ? 2 : 3) : Math.random() < 0.55 ? 2 : 1;
      const direction: "ltr" | "rtl" = Math.random() < 0.5 ? "ltr" : "rtl";
      const baseStartY = randomBetween(10, 78);
      const baseDrift = randomBetween(-14, 14);
      const baseDuration = randomBetween(11, 17);

      setBirds((prev) => {
        if (prev.length >= maxActiveBirds) return prev;
        const availableSlots = maxActiveBirds - prev.length;
        const count = Math.min(flockSize, availableSlots);

        const created: BirdInstance[] = Array.from({ length: count }, (_, idx) => {
          const startY = clamp(baseStartY + randomBetween(-6, 6), 6, 84);
          const endY = clamp(startY + baseDrift + randomBetween(-5, 5), 6, 86);
          const midY = clamp((startY + endY) / 2 + randomBetween(-6, 6), 5, 86);

          return {
            id: nextIdRef.current++,
            direction,
            startY,
            midY,
            endY,
            duration: baseDuration + randomBetween(-1.5, 2.2),
            delay: idx * randomBetween(0.25, 0.75),
            scale: randomBetween(isMobile ? 0.52 : 0.6, isMobile ? 0.92 : 1.12),
            opacity: randomBetween(0.18, 0.32),
            flapDuration: randomBetween(0.42, 0.68),
            bobDuration: randomBetween(1.8, 2.8),
          };
        });

        return [...prev, ...created];
      });

      const nextDelay = randomBetween(2400, 5600);
      spawnTimer = setTimeout(spawnFlock, nextDelay);
    };

    spawnTimer = setTimeout(spawnFlock, randomBetween(450, 1100));

    return () => {
      isCancelled = true;
      if (spawnTimer) clearTimeout(spawnTimer);
    };
  }, [enabled, isMobile]);

  if (!enabled || birds.length === 0) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      {birds.map((bird) => {
        const isLtr = bird.direction === "ltr";
        const flyStyle: BirdStyle = {
          "--bird-start-x": isLtr ? "-12vw" : "112vw",
          "--bird-mid-x": "50vw",
          "--bird-end-x": isLtr ? "112vw" : "-12vw",
          "--bird-start-y": `${bird.startY}vh`,
          "--bird-mid-y": `${bird.midY}vh`,
          "--bird-end-y": `${bird.endY}vh`,
          "--bird-opacity": bird.opacity,
          "--bird-scale": bird.scale,
          animation: `bird-fly ${bird.duration}s linear ${bird.delay}s 1 forwards`,
        };

        return (
          <div
            key={bird.id}
            style={flyStyle}
            onAnimationEnd={(event) => {
              if (event.animationName !== "bird-fly") return;
              setBirds((prev) => prev.filter((item) => item.id !== bird.id));
            }}
            className="absolute left-0 top-0 text-primary dark:text-primary will-change-transform"
          >
            <div
              style={{
                animation: `bird-bob ${bird.bobDuration}s ease-in-out infinite`,
              }}
              className="will-change-transform"
            >
              <svg
                viewBox="0 0 64 32"
                className="h-7 w-14 overflow-visible"
                style={{
                  transform: isLtr ? "rotate(5deg)" : "scaleX(-1) rotate(5deg)",
                }}
              >
                <ellipse cx="32" cy="18.5" rx="3.1" ry="1.6" fill="currentColor" />
                <path
                  d="M31 18 C25 10, 14 7, 5 12 C13 13, 21 15, 29 19 Z"
                  fill="currentColor"
                  style={{
                    transformOrigin: "31px 18px",
                    animation: `bird-wing-left ${bird.flapDuration}s ease-in-out infinite`,
                  }}
                />
                <path
                  d="M33 18 C39 10, 50 7, 59 12 C51 13, 43 15, 35 19 Z"
                  fill="currentColor"
                  style={{
                    transformOrigin: "33px 18px",
                    animation: `bird-wing-right ${bird.flapDuration}s ease-in-out infinite`,
                  }}
                />
              </svg>
            </div>
          </div>
        );
      })}
    </div>
  );
}

