"use client";

import { m, useInView, useMotionValue, useSpring } from "framer-motion";
import { ExternalLink } from "lucide-react";
import { memo, useState, useRef, useEffect, useCallback } from "react";

import { ExperienceDict } from "@/types/i18n";
import { useLongPress } from "@/hooks/use-long-press";
import { useLongPressStore } from "@/stores/use-longpress-store";
import ImageWithFallback from "@/components/ui/image-with-fallback";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { useMotionEnabled } from "@/hooks/use-motion-enabled";
import { whenMotionEnabled } from "@/lib/motion";
import { Skeleton, useSectionReady } from "@/components/ui/skeleton";

const ExperienceDot = memo(function ExperienceDot({ exp, isEven, dict, onSelect, isActive, setNodeRef }: {
  exp: NonNullable<ExperienceDict["items"]>[number];
  isEven: boolean;
  dict: ExperienceDict;
  onSelect: (id: string, trigger: HTMLButtonElement) => void;
  isActive: boolean;
  setNodeRef: (id: string, node: HTMLLIElement | null) => void;
}) {
  const motionEnabled = useMotionEnabled();
  const { isActive: isHovered, handlers } = useLongPress("experience", exp.id, "lp-exp");
  const [isExpanded, setIsExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(cardRef, {
    once: false,
    margin: "-12% 0px -12% 0px",
    amount: 0.25,
  });
  const assignNodeRef = useCallback((node: HTMLLIElement | null) => {
    setNodeRef(exp.id, node);
  }, [exp.id, setNodeRef]);
  const transitionClass = motionEnabled ? "transition-all duration-500" : "";
  const colorTransitionClass = motionEnabled ? "transition-colors" : "";
  const opacityTransitionClass = motionEnabled ? "transition-opacity duration-500" : "";

  useEffect(() => {
    const description = descriptionRef.current;
    if (!description) return;

    const checkTruncation = () => {
      const { scrollHeight, clientHeight } = description;
      setIsTruncated(scrollHeight > clientHeight || isExpanded);
    };
    checkTruncation();
    const frame = window.requestAnimationFrame(checkTruncation);
    const observer = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(checkTruncation);
    observer?.observe(description);
    if (!observer) window.addEventListener("resize", checkTruncation);

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      if (!observer) window.removeEventListener("resize", checkTruncation);
    };
  }, [exp.description, isExpanded]);

  return (
    <li
      ref={assignNodeRef}
      role="listitem"
      className={`relative flex w-full flex-col items-stretch pl-10 ${isEven ? "md:flex-row" : "md:flex-row-reverse"} md:items-center md:pl-0 ${isHovered || isActive ? "z-40" : "z-10"}`}
      onMouseEnter={() => {
        // Sync desktop hover with store
        if (window.matchMedia("(hover: hover)").matches) {
          useLongPressStore.getState().setActive("experience", exp.id);
        }
      }}
      onMouseLeave={() => {
        // Only clear on desktop mouse leave, not on touch
        if (window.matchMedia("(hover: hover)").matches) {
          const state = useLongPressStore.getState();
          if (state.activeSection === "experience" && state.activeId === exp.id) {
            state.clear();
          }
        }
      }}
    >
      {/* Card Section */}
      <div className="w-full md:w-1/2 flex justify-center md:px-8 2xl:px-12 order-none">
        <m.div
          ref={cardRef}
          {...whenMotionEnabled(motionEnabled, {
            initial: { opacity: 0, y: 28, scale: 0.96 },
            animate: isInView
              ? { opacity: 1, y: 0, scale: 1 }
              : { opacity: 0, y: 28, scale: 0.96 },
            transition: {
              duration: 0.45,
              ease: [0.22, 1, 0.36, 1],
            },
          })}
          className="w-full max-w-md xl:max-w-lg 2xl:max-w-2xl z-20 pointer-events-auto"
        >
          <m.div
            {...whenMotionEnabled(motionEnabled, { whileHover: { y: -5, scale: 1.02 } })}
            className={`lp-exp relative border rounded-3xl p-6 2xl:p-8 ${transitionClass} group/card overflow-hidden ${isHovered ? "shadow-primary/10 bg-card border-primary/40 -translate-y-1 scale-[1.02]" : "bg-card/85 border-primary/20 shadow-xl"}`}
            onMouseEnter={() => {
              useLongPressStore.getState().setActive("experience", exp.id);
            }}
            {...handlers}
          >
            {/* Hover Glow Effect */}
            <div className={`absolute -inset-px bg-linear-to-br from-primary/20 via-transparent to-transparent ${opacityTransitionClass} ${isHovered ? "opacity-100" : "opacity-0 md:group-hover/card:opacity-100"}`} />

            <div className="relative z-10 pt-8 md:pt-0">
              <div className="flex flex-col gap-1 mb-4 2xl:gap-2 2xl:mb-6">
                <span className="text-[10px] xl:text-xs font-black text-primary/70 uppercase tracking-[0.2em]">{exp.period}</span>
                <h3 className={`text-xl md:text-2xl xl:text-3xl font-black ${colorTransitionClass} leading-tight ${isHovered ? "text-primary" : "md:group-hover/card:text-primary"}`}>{exp.position}</h3>
                <div className="flex items-center gap-2 2xl:gap-3">
                  {exp.logo && (
                    <ImageWithFallback
                      src={exp.logo}
                      alt={exp.company}
                      fallbackSrc="/placeholders/logo-fallback.svg"
                      width={24}
                      height={24}
                      sizes="24px"
                      className="h-5 w-5 xl:h-6 xl:w-6 object-contain rounded-sm"
                    />
                  )}
                  <p className={`text-sm xl:text-base font-bold transition-colors ${isHovered ? "text-foreground" : "text-muted-foreground/80 md:group-hover/card:text-foreground"}`}>{exp.company}</p>
                </div>
              </div>

              <p 
                ref={descriptionRef}
                className={`text-start text-xs xl:text-sm text-muted-foreground leading-relaxed transition-all duration-300 cursor-pointer ${isExpanded ? "" : "line-clamp-2 md:line-clamp-3"} ${isExpanded ? "mb-2" : "mb-0"}`}
                onClick={(e) => {
                  if (isTruncated) {
                    e.stopPropagation();
                    setIsExpanded(!isExpanded);
                  }
                }}
              >
                {exp.description[0]}
              </p>

              {isTruncated && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsExpanded(!isExpanded);
                  }}
                  className="text-[0.625rem] xl:text-xs font-bold text-primary hover:text-primary/80 transition-colors mb-4 focus:outline-hidden block cursor-pointer"
                >
                  {isExpanded ? dict.showLess : dict.showMore}
                </button>
              )}
              {!isTruncated && <div className="mb-4" />}

              {exp.previewImage && (
                <div className="mb-4 overflow-hidden rounded-2xl border border-border/70 bg-muted aspect-video">
                  <ImageWithFallback
                    src={exp.previewImage}
                    alt={exp.previewAlt || `${exp.company} preview`}
                    fallbackSrc="/placeholders/project-fallback.svg"
                    width={960}
                    height={540}
                    sizes="(max-width: 768px) 90vw, 420px"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover/card:scale-105"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  className={`inline-flex items-center gap-2 text-[0.625rem] xl:text-xs font-black text-primary uppercase tracking-widest cursor-pointer hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary ${opacityTransitionClass}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(exp.id, e.currentTarget);
                  }}
                >
                  <span>{dict.viewDetails}</span>
                  <span aria-hidden="true" className={`h-px bg-primary ${transitionClass} ${isHovered ? "w-8 xl:w-12" : "w-4 xl:w-6 md:group-hover/card:w-8 xl:md:group-hover/card:w-12"}`} />
                </button>
                {exp.projectUrl && (
                  <a
                    href={exp.projectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-[0.625rem] xl:text-xs font-bold text-muted-foreground hover:text-primary transition-colors"
                  >
                    <span>Qualita Compro</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>

            <div className={`absolute top-6 right-6 max-w-[calc(100%-3rem)] transition-opacity ${isHovered ? "opacity-100" : "opacity-30 md:group-hover/card:opacity-100"}`}>
              <div className="px-2 py-0.5 text-right text-[8px] leading-tight xl:text-[10px] bg-primary/10 text-primary border border-primary/20 rounded-full font-black tracking-widest uppercase whitespace-normal">
                {exp.location}
              </div>
            </div>
          </m.div>
        </m.div>
      </div>

      {/* Bullet / Dot in the Middle */}
      <div
        className="lp-exp absolute left-4 md:left-1/2 -translate-x-1/2 z-30"
        onMouseEnter={() => {
          useLongPressStore.getState().setActive("experience", exp.id);
        }}
      >
        <m.button
          type="button"
          {...whenMotionEnabled(motionEnabled, {
            animate: {
              scale: isHovered ? 1.8 : isActive ? 1.35 : 1,
              backgroundColor: isHovered || isActive ? "var(--primary)" : "rgba(0,0,0,0)"
            },
          })}
          className={`h-6 w-6 xl:h-8 xl:w-8 rounded-full bg-background border-2 border-primary flex items-center justify-center cursor-pointer shadow-[0_0_20px_rgba(var(--primary),0.3)] ${motionEnabled ? "transition-all" : ""} group ${isActive ? "ring-2 ring-primary/40 ring-offset-2 ring-offset-background" : ""}`}
          aria-current={isActive ? "step" : undefined}
          aria-label={isActive ? `${exp.position} — current experience` : exp.position}
          {...handlers}
        >
          <m.div
            {...whenMotionEnabled(motionEnabled, {
              animate: {
                scale: isHovered ? 0.5 : isActive ? 0.7 : 1,
                backgroundColor: isHovered || isActive ? "#ffffff" : "var(--primary)"
              },
            })}
            className="h-2 w-2 xl:h-3 xl:w-3 rounded-full bg-primary"
          />

          {/* Pulse effect when hovered */}
          {isHovered && motionEnabled && (
            <m.div
              initial={{ scale: 1, opacity: 0.5 }}
              animate={{ scale: 2.5, opacity: 0 }}
              transition={{ repeat: Infinity, duration: 1 }}
              className="absolute inset-0 rounded-full bg-primary/30"
            />
          )}
        </m.button>
      </div>

      {/* Date/Period Section */}
      <div className={`hidden md:flex w-1/2 ${isEven ? "justify-start" : "justify-end"} px-12 xl:px-20`}>
        <m.div
          {...whenMotionEnabled(motionEnabled, {
            animate: {
              opacity: isHovered ? 1 : 0.3,
              x: isHovered ? (isEven ? 10 : -10) : 0,
              color: isHovered ? "var(--primary)" : "var(--muted-foreground)"
            },
          })}
          className="text-sm xl:text-lg font-black uppercase tracking-[0.3em] transition-colors"
        >
          {exp.period}
        </m.div>
      </div>

      {/* Mobile Date - only visible if not desktop */}
      <div className="md:hidden ml-12 mt-2 mb-4">
        <span className="text-[0.625rem] font-black text-muted-foreground tracking-widest">{exp.period}</span>
      </div>
    </li>
  );
});

export default function ExperienceJourney({ dict }: { dict: ExperienceDict }) {
  const { ref: sectionRef, ready } = useSectionReady<HTMLElement>();
  const motionEnabled = useMotionEnabled();
  const isMobile = useIsMobile();
  const experiences = dict.items;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(() => experiences[0]?.id ?? null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const activeIdRef = useRef(activeId);
  const progress = useMotionValue(0);
  const smoothProgress = useSpring(progress, {
    stiffness: 120,
    damping: 24,
    restDelta: 0.001,
  });
  const frameRef = useRef<number | null>(null);

  const selected = experiences.find((exp) => String(exp.id) === String(selectedId)) ?? null;

  const setNodeRef = useCallback((id: string, node: HTMLLIElement | null) => {
    if (node) {
      nodeRefs.current[id] = node;
    } else {
      delete nodeRefs.current[id];
    }
  }, []);

  useEffect(() => {
    if (!experiences.some((exp) => exp.id === activeIdRef.current)) {
      const nextActiveId = experiences[0]?.id ?? null;
      activeIdRef.current = nextActiveId;
      setActiveId(nextActiveId);
    }
  }, [experiences]);

  useEffect(() => {
    useLongPressStore.getState().clear();
  }, [isMobile]);

  useEffect(() => {
    const updateTimeline = () => {
      frameRef.current = null;
      const timeline = timelineRef.current;
      if (!timeline || experiences.length === 0) return;

      const timelineRect = timeline.getBoundingClientRect();
      const anchor = window.innerHeight * 0.65;
      const isAtBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;

      let activeIndex = 0;
      experiences.forEach((exp, index) => {
        const node = nodeRefs.current[exp.id];
        if (!node) return;
        const nodeRect = node.getBoundingClientRect();
        const nodeCenter = nodeRect.top + nodeRect.height / 2;
        if (nodeCenter <= anchor || isAtBottom) activeIndex = index;
      });

      const nextActiveId = experiences[activeIndex]?.id ?? null;
      if (nextActiveId !== activeIdRef.current) {
        activeIdRef.current = nextActiveId;
        setActiveId(nextActiveId);
      }

      const railStart = timelineRect.top;
      const railLength = Math.max(timelineRect.height, 1);
      const rawProgress = isAtBottom ? 1 : (anchor - railStart) / railLength;
      progress.set(Math.min(Math.max(rawProgress, 0), 1));
    };

    const scheduleTimelineUpdate = () => {
      if (frameRef.current === null) {
        frameRef.current = window.requestAnimationFrame(updateTimeline);
      }
    };

    scheduleTimelineUpdate();
    window.addEventListener("scroll", scheduleTimelineUpdate, { passive: true });
    window.addEventListener("resize", scheduleTimelineUpdate);

    const timeline = timelineRef.current;
    const timelineObserver = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(scheduleTimelineUpdate);
    if (timeline && timelineObserver) {
      timelineObserver.observe(timeline);
    }

    return () => {
      window.removeEventListener("scroll", scheduleTimelineUpdate);
      window.removeEventListener("resize", scheduleTimelineUpdate);
      timelineObserver?.disconnect();
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [experiences, progress]);

  if (!ready) {
    return (
      <section
        id="experience"
        ref={sectionRef}
        aria-busy="true"
        aria-label={dict.title}
        className="py-24 w-full px-4 sm:px-10 lg:px-20 xl:px-24 2xl:px-32 relative"
      >
        <div className="mx-auto space-y-16">
          <div className="flex justify-center">
            <Skeleton variant="title" className="h-12 w-72 sm:w-96" />
          </div>
          <div className="relative space-y-14">
            <div className="hidden md:block absolute left-1/2 top-0 bottom-0 w-1 -translate-x-1/2 bg-border/40" />
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className={`flex flex-col md:flex-row items-center gap-8 ${
                  idx % 2 === 1 ? "md:flex-row-reverse" : ""
                }`}
              >
                <div className="w-full md:w-1/2 md:px-12 xl:px-20">
                  <div className="p-6 xl:p-8 rounded-3xl border border-border/60 bg-card/50 space-y-4">
                    <div className="flex items-center gap-4">
                      <Skeleton variant="card" className="w-16 h-16 shrink-0 rounded-2xl" />
                      <div className="flex-1 space-y-2">
                        <Skeleton variant="text" className="h-6 w-3/4" />
                        <Skeleton variant="text" className="h-4 w-1/2" />
                      </div>
                    </div>
                    <Skeleton variant="text" className="h-4 w-full" />
                    <Skeleton variant="text" className="h-4 w-5/6" />
                    <div className="flex gap-2 pt-2">
                      <Skeleton variant="pill" className="h-6 w-20" />
                      <Skeleton variant="pill" className="h-6 w-24" />
                      <Skeleton variant="pill" className="h-6 w-16" />
                    </div>
                  </div>
                </div>
                <div className="hidden md:flex w-1/2 px-12 xl:px-20">
                  <Skeleton variant="text" className="h-5 w-40" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="experience" ref={sectionRef} aria-labelledby="experience-title" className="py-24 w-full px-4 sm:px-10 lg:px-20 xl:px-24 2xl:px-32 relative">
      <div className="mx-auto">
        <m.h2
          id="experience-title"
          {...whenMotionEnabled(motionEnabled, {
            initial: { opacity: 0, y: 20 },
            whileInView: { opacity: 1, y: 0 },
            viewport: { once: false, amount: 0.2 },
            transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
          })}
          className="text-4xl md:text-5xl xl:text-6xl font-black mb-20 text-center bg-clip-text text-transparent bg-linear-to-r from-primary via-primary/80 to-primary/60"
        >
          {dict.title}
        </m.h2>

        <div ref={timelineRef} className="relative">
          {/* Vertical Line - Center Positioned */}
          <div
            aria-hidden="true"
            className="absolute left-4 md:left-1/2 top-0 bottom-0 w-1 -translate-x-1/2 bg-linear-to-b from-primary via-primary/50 to-transparent"
          />
          <m.div
            aria-hidden="true"
            className="absolute left-4 md:left-1/2 top-0 w-1 -translate-x-1/2 origin-top rounded-full bg-primary shadow-[0_0_12px_rgba(var(--primary),0.45)]"
            style={{ scaleY: motionEnabled ? smoothProgress : progress, height: "100%" }}
          />

          <div role="list" aria-label={dict.title} className="space-y-12 md:space-y-24">
            {experiences.map((exp, index) => (
              <ExperienceDot
                key={exp.id}
                exp={exp}
                isEven={index % 2 === 0}
                dict={dict}
                onSelect={(id) => setSelectedId(id)}
                isActive={activeId === exp.id}
                setNodeRef={(id, node) => setNodeRef(id, node)}
              />
            ))}
          </div>
        </div>
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}
        >
          <m.div
            {...whenMotionEnabled(motionEnabled, {
              initial: { opacity: 0, scale: 0.95 },
              animate: { opacity: 1, scale: 1 },
            })}
            className="bg-card border rounded-3xl shadow-xl w-full max-w-2xl xl:max-w-4xl max-h-[90vh] overflow-y-auto p-8"
          >
            <div className="flex items-start justify-between gap-4 mb-6 xl:mb-8">
              <div>
                <h3 className="text-lg md:text-xl xl:text-2xl font-bold text-primary">{selected.position}</h3>
                <div className="flex items-center gap-2 xl:gap-4 mt-2">
                  {selected.logo && (
                    <ImageWithFallback
                      src={selected.logo}
                      alt={selected.company}
                      fallbackSrc="/placeholders/logo-fallback.svg"
                      width={28}
                      height={28}
                      sizes="28px"
                      className="h-5 w-5 xl:h-6 xl:w-6 object-contain rounded-sm"
                    />
                  )}
                  <p className="text-sm xl:text-base font-semibold">{selected.company}</p>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 xl:mt-3 text-xs text-muted-foreground">
                  <span>{selected.period}</span>
                  <span className="hidden sm:inline">•</span>
                  <span>{selected.location}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="p-2 rounded-full hover:bg-muted transition-colors"
                aria-label="Close modal"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-4 xl:space-y-6">
              {selected.previewImage && (
                <div className="space-y-2">
                  <div className="overflow-hidden rounded-2xl border border-border/70 bg-muted aspect-video">
                    <ImageWithFallback
                      src={selected.previewImage}
                      alt={selected.previewAlt || `${selected.company} preview`}
                      fallbackSrc="/placeholders/project-fallback.svg"
                      width={960}
                      height={540}
                      sizes="(max-width: 768px) 90vw, 720px"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  {selected.projectUrl && (
                    <a
                      href={selected.projectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                    >
                      <span>Qualita Compro</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              )}

              <h4 className="font-bold text-xs uppercase tracking-widest text-muted-foreground">{dict.responsibilities}</h4>
              <ul className="space-y-3 xl:space-y-4">
                {selected.description.map((item, idx) => (
                  <li key={idx} className="flex gap-3 text-start text-sm text-muted-foreground leading-relaxed">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                    {item}
                  </li>
                ))}
              </ul>

              <h4 className="font-bold text-xs uppercase tracking-widest text-muted-foreground mt-8 xl:mt-10">{dict.techStack}</h4>
              <div className="flex flex-wrap gap-2 xl:gap-3">
                {selected.techStack.map((tech) => (
                  <span
                    key={tech}
                    className="px-3 py-1 bg-primary/5 text-primary border border-primary/10 rounded-full text-xs font-medium"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </m.div>
        </div>
      )}
    </section>
  );
}
