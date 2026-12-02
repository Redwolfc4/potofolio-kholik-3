"use client";

import React, { useEffect, useState, useRef } from "react";
import { m } from "framer-motion";
import { ExternalLink } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";

import type { ProjectsDict, ProjectItem } from "@/types/i18n";
import { useLongPress } from "@/hooks/use-long-press";
import { useLongPressStore } from "@/stores/use-longpress-store";
import ImageWithFallback from "@/components/ui/image-with-fallback";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { useMotionEnabled } from "@/hooks/use-motion-enabled";
import { whenMotionEnabled } from "@/lib/motion";
import { EmblaNavButtons } from "@/components/ui/embla-nav-buttons";
import { useEmblaControls } from "@/hooks/use-embla-controls";
import { GithubIcon } from "@/components/ui/brand-icons";
import { Skeleton, useSectionReady } from "@/components/ui/skeleton";

interface ProjectCardProps {
  project: ProjectItem;
  index: number;
  dict: ProjectsDict;
}

function ProjectCard({ project, index, dict }: ProjectCardProps) {
  const { isActive, handlers } = useLongPress("projects", project.id, "lp-project");
  const [isExpanded, setIsExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);
  const descriptionRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const checkTruncation = () => {
      if (descriptionRef.current) {
        const { scrollHeight, clientHeight } = descriptionRef.current;
        setIsTruncated(scrollHeight > clientHeight || isExpanded);
      }
    };

    checkTruncation();
    const timer = setTimeout(checkTruncation, 300); // Wait for animations
    window.addEventListener("resize", checkTruncation);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", checkTruncation);
    };
  }, [project.description, isExpanded, isActive]);

  return (
    <m.div
      key={project.id}
      initial={{ opacity: 0, scale: 0.96 }}
      whileInView={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.1 }}
      viewport={{ once: true, amount: 0.2 }}
      {...handlers}
      onMouseEnter={() => {
        if (window.matchMedia("(hover: hover)").matches) {
          useLongPressStore.getState().setActive("projects", project.id);
        }
      }}
      onMouseLeave={() => {
        if (window.matchMedia("(hover: hover)").matches) {
          const state = useLongPressStore.getState();
          if (state.activeSection === "projects" && state.activeId === project.id) {
            state.clear();
          }
        }
      }}
      className={`lp-project shrink-0 w-[76vw] sm:w-72 md:w-72 lg:w-80 xl:w-84 2xl:w-96 group relative bg-card rounded-2xl overflow-hidden cursor-pointer transition-shadow after:absolute after:inset-0 after:rounded-2xl after:border after:border-border after:pointer-events-none ${isActive ? "shadow-lg after:border-primary/60" : "shadow-sm hover:shadow-lg hover:after:border-primary/60"}`}
    >
      <div className="aspect-video bg-muted relative overflow-hidden">
        <ImageWithFallback
          src={project.image}
          alt={project.title}
          fallbackSrc="/placeholders/project-fallback.svg"
          width={960}
          height={540}
          sizes="(max-width: 640px) 76vw, (max-width: 1024px) 288px, 336px"
          className={`w-full h-full object-cover transition-transform duration-500 ${isActive ? "scale-105" : "md:group-hover:scale-105"}`}
        />
      </div>
      <div className="p-4 xl:p-5 2xl:p-6">
        <h3 className="text-lg xl:text-xl 2xl:text-2xl font-bold mb-1.5 xl:mb-2">{project.title}</h3>
        <p
          ref={descriptionRef}
          className={`text-start text-muted-foreground text-xs xl:text-sm transition-all duration-300 cursor-pointer ${isExpanded ? "" : "line-clamp-3"} ${isExpanded ? "mb-2" : "mb-3 xl:mb-4"}`}
          onClick={(e) => {
            if (isTruncated) {
              e.stopPropagation();
              setIsExpanded(!isExpanded);
            }
          }}
        >
          {project.description}
        </p>

        {isTruncated && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded(!isExpanded);
            }}
            className="text-[0.625rem] xl:text-xs font-bold text-primary hover:text-primary/80 transition-colors mb-3 focus:outline-hidden block cursor-pointer"
          >
            {isExpanded ? dict.showLess : dict.showMore}
          </button>
        )}
        <div className="flex flex-wrap gap-1.5 xl:gap-2 mb-4 xl:mb-5">
          {project.techStack.map((tech: string) => (
            <span
              key={tech}
              className="px-2 py-0.5 xl:px-2.5 xl:py-1 bg-secondary text-secondary-foreground rounded-md text-[0.625rem] xl:text-xs uppercase font-bold tracking-wider"
            >
              {tech}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-4">
          {project.projectUrl && (
            <a
              href={project.projectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline flex items-center gap-1 text-xs xl:text-sm font-medium"
            >
              {dict.liveDemo} <ExternalLink className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
            </a>
          )}
          {project.github && (
            <a
              href={project.github}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs xl:text-sm font-medium transition-colors"
            >
              {dict.sourceCode} <GithubIcon className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
            </a>
          )}
        </div>
      </div>
    </m.div>
  );
}

export default function Projects({ dict }: { dict: ProjectsDict }) {
  const isMobile = useIsMobile();
  const motionEnabled = useMotionEnabled();
  const projects = dict.items;
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: false,
    align: "center",
    containScroll: "trimSnaps",
  });

  const { ref: sectionRef, ready } = useSectionReady<HTMLElement>();
  const { mounted, prevBtnDisabled, nextBtnDisabled } = useEmblaControls(emblaApi, isMobile);

  if (!ready) {
    return (
      <section
        id="projects"
        ref={sectionRef}
        aria-busy="true"
        aria-label={dict.title}
        className="w-full relative overflow-hidden"
      >
        <div className="pt-12 pb-16 sm:pt-14 sm:pb-20 px-4 sm:px-10 w-full max-w-7xl mx-auto">
          <div className="flex justify-center mb-10 sm:mb-14">
            <Skeleton variant="title" className="h-10 sm:h-12 w-60 sm:w-80" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-3xl border border-border/60 bg-card/50 overflow-hidden p-5 space-y-4"
              >
                <Skeleton variant="card" className="aspect-video w-full rounded-2xl" />
                <Skeleton variant="title" className="h-6 w-3/4" />
                <Skeleton variant="text" className="h-4 w-full" />
                <Skeleton variant="text" className="h-4 w-4/5" />
                <div className="flex gap-2 pt-2">
                  <Skeleton variant="pill" className="h-6 w-16" />
                  <Skeleton variant="pill" className="h-6 w-20" />
                  <Skeleton variant="pill" className="h-6 w-16" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="projects" ref={sectionRef} className="w-full relative overflow-hidden">
      {/* Background Decorative Element – simplified for performance */}
      <div className="absolute inset-0 pointer-events-none -z-10 overflow-hidden">
        <div className="absolute -top-12 -left-12 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
      </div>
      <div className="mx-auto px-10 py-10 md:py-12 xl:py-16 2xl:py-24">
        <m.h2
          {...whenMotionEnabled(motionEnabled, {
            initial: { opacity: 0, y: 20 },
            whileInView: { opacity: 1, y: 0 },
            viewport: { once: true },
          })}
          className="text-3xl md:text-4xl xl:text-5xl 2xl:text-6xl font-bold text-center"
        >
          {dict.title}
        </m.h2>
      </div>
      <div className="bg-muted/50">
        <div className="px-10 py-12 md:py-14 xl:py-16 2xl:py-20">
          <div className="relative overscroll-x-none touch-pan-y">
            <EmblaNavButtons
              mounted={mounted}
              prevDisabled={prevBtnDisabled}
              nextDisabled={nextBtnDisabled}
              onPrev={() => emblaApi?.scrollPrev()}
              onNext={() => emblaApi?.scrollNext()}
              prevLabel="Previous project"
              nextLabel="Next project"
              prevClassName="absolute left-0 md:-left-4 top-1/2 -translate-y-1/2 z-10 p-2 xl:p-3 2xl:p-4 rounded-full border bg-card hover:bg-accent transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-card"
              nextClassName="absolute right-0 md:-right-4 top-1/2 -translate-y-1/2 z-10 p-2 xl:p-3 2xl:p-4 rounded-full border bg-card hover:bg-accent transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-card"
              iconClassName="w-4 h-4 xl:w-6 xl:h-6 2xl:w-8 2xl:h-8"
            />

            <div
              ref={emblaRef}
              className="overflow-hidden cursor-grab active:cursor-grabbing touch-pan-y overscroll-x-none"
            >
              <div className="flex gap-6 pb-4">
                {projects?.map((project: ProjectItem, index: number) => (
                  <ProjectCard key={project.id} project={project} index={index} dict={dict} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
