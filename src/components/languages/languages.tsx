"use client";

import { m } from "framer-motion";
import { Languages, Globe, LucideIcon } from "lucide-react";
import { LanguagesDict } from "@/types/i18n";
import { useMotionEnabled } from "@/hooks/use-motion-enabled";
import { whenMotionEnabled } from "@/lib/motion";
import { Skeleton, useSectionReady } from "@/components/ui/skeleton";

const iconMap: Record<string, LucideIcon> = {
  Languages,
  Globe,
};

export default function LanguageSection({ dict }: { dict: LanguagesDict }) {
  const { ref: sectionRef, ready } = useSectionReady<HTMLElement>();
  const motionEnabled = useMotionEnabled();
  const getLevelWidth = (level: string): string => {
    if (level === "Native") return "100%";
    if (level.includes("Working")) return "75%";
    return "30%";
  };

  if (!ready) {
    return (
      <section
        id="languages"
        ref={sectionRef}
        aria-busy="true"
        aria-label={dict.title}
        className="py-20 w-full flex flex-col items-center justify-center bg-background/70 border-y border-border/50 relative overflow-hidden"
      >
        <div className="max-w-4xl w-full px-6 space-y-10">
          <div className="flex justify-center">
            <Skeleton variant="title" className="h-10 w-52" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="p-6 rounded-2xl border border-border/60 bg-card/50 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <Skeleton variant="text" className="h-6 w-28" />
                  <Skeleton variant="pill" className="h-6 w-16" />
                </div>
                <Skeleton variant="text" className="h-3 w-full" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="languages" ref={sectionRef} className="py-20 w-full flex flex-col items-center justify-center bg-background/70 border-y border-border/50 relative overflow-hidden">
      {/* Removed floating orbs for performance – section is already complex with backdrop-blur cards */}
      <div className="container px-4 md:px-6 relative z-10">
        <m.div
          {...whenMotionEnabled(motionEnabled, {
            initial: { opacity: 0, y: 20 },
            whileInView: { opacity: 1, y: 0 },
            viewport: { once: true },
          })}
          className="flex flex-col items-center text-center space-y-4 mb-12"
        >
          <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl bg-clip-text text-transparent bg-linear-to-r from-foreground to-foreground/60">
            {dict.title}
          </h2>
          <div className="w-20 h-1.5 bg-primary rounded-full" />
        </m.div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 justify-center">
          {dict.items.map((item, index) => {
            const Icon = iconMap[item.icon as string] || Globe;
            const levelWidth = getLevelWidth(item.level);

            return (
              <m.div
                key={item.name}
                {...whenMotionEnabled(motionEnabled, {
                  initial: { opacity: 0, y: 20 },
                  whileInView: { opacity: 1, y: 0 },
                  viewport: { once: true },
                  transition: { delay: index * 0.1 },
                  whileHover: { y: -5 },
                })}
                className="group relative flex min-h-[clamp(16rem,14rem+4vw,19rem)] flex-col overflow-hidden rounded-2xl border border-border/50 bg-card p-[clamp(1.25rem,1rem+0.9vw,2rem)] transition-all duration-300 hover:border-primary/50"
              >
                <div className="absolute right-[clamp(0.75rem,0.5rem+0.8vw,1.5rem)] top-[clamp(0.75rem,0.5rem+0.8vw,1.5rem)] opacity-5 transition-opacity group-hover:opacity-10">
                  <div className="size-[clamp(3.75rem,3rem+2vw,5.5rem)]">
                    <Icon className="size-full" />
                  </div>
                </div>

                <div className="mb-[clamp(1rem,0.75rem+0.8vw,1.5rem)] grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-[clamp(0.875rem,0.6rem+0.8vw,1.25rem)]">
                  <div className="flex size-[clamp(3rem,2.6rem+1.4vw,4.25rem)] shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                    <Icon className="size-[clamp(1.25rem,1rem+0.8vw,1.75rem)]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[clamp(1.125rem,1rem+0.5vw,1.375rem)] font-bold leading-tight">
                      {item.name}
                    </h3>
                    <p className="text-[clamp(0.875rem,0.8rem+0.3vw,1rem)] font-medium leading-tight text-primary">
                      {item.level}
                    </p>
                  </div>
                </div>

                <div className="mt-auto space-y-[clamp(0.75rem,0.6rem+0.4vw,1rem)]">
                  <p className="text-[clamp(0.925rem,0.85rem+0.2vw,1rem)] leading-relaxed text-muted-foreground">
                    {item.proficiency}
                  </p>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <m.div
                      {...whenMotionEnabled(motionEnabled, {
                        initial: { width: 0 },
                        whileInView: { width: levelWidth },
                        transition: { duration: 1, delay: 0.5 },
                      })}
                      style={!motionEnabled ? { width: levelWidth } : undefined}
                      className="h-full bg-primary"
                    />
                  </div>
                </div>
              </m.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
