"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Skeleton, useSkeletonTimeout } from "@/components/ui/skeleton";

type EmblaNavButtonsProps = {
  mounted: boolean;
  prevDisabled: boolean;
  nextDisabled: boolean;
  onPrev: () => void;
  onNext: () => void;
  prevLabel: string;
  nextLabel: string;
  prevClassName: string;
  nextClassName: string;
  iconClassName: string;
};

export function EmblaNavButtons({
  mounted,
  prevDisabled,
  nextDisabled,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  prevClassName,
  nextClassName,
  iconClassName,
}: EmblaNavButtonsProps) {
  const timedOut = useSkeletonTimeout(!mounted, 3000);

  if (!mounted && !timedOut) {
    return (
      <>
        <span className={`${prevClassName} pointer-events-none`} aria-hidden="true">
          <Skeleton variant="circle" className={iconClassName} />
        </span>
        <span className={`${nextClassName} pointer-events-none`} aria-hidden="true">
          <Skeleton variant="circle" className={iconClassName} />
        </span>
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={onPrev}
        disabled={!mounted || prevDisabled}
        aria-label={prevLabel}
        className={prevClassName}
      >
        <ChevronLeft className={iconClassName} />
      </button>
      <button
        type="button"
        onClick={onNext}
        disabled={!mounted || nextDisabled}
        aria-label={nextLabel}
        className={nextClassName}
      >
        <ChevronRight className={iconClassName} />
      </button>
    </>
  );
}
