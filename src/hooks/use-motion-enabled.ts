"use client";

import { useReducedMotion } from "framer-motion";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { useHasMounted } from "@/hooks/use-has-mounted";

export function useMotionEnabled() {
  const isMobile = useIsMobile();
  const prefersReducedMotion = useReducedMotion();
  const hasMounted = useHasMounted();

  return hasMounted && !isMobile && !prefersReducedMotion;
}
