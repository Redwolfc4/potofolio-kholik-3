"use client";

import { FooterDict } from "@/types/i18n";
import { Skeleton, useSectionReady } from "@/components/ui/skeleton";
import { socialLinksData } from "./data";
import { SocialLinks } from "./social-links";

export default function SiteFooter({ dict }: { dict: FooterDict }) {
  const { ref, ready } = useSectionReady<HTMLElement>({ revealOnView: true });

  if (!ready) {
    return (
      <footer
        ref={ref}
        aria-label="Loading footer"
        className="w-full border-t border-border/80 bg-card/40 backdrop-blur"
      >
        <div className="px-10 py-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-4 w-72 max-w-full" />
            </div>
            <div className="flex items-center gap-4">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} variant="circle" className="h-9 w-9" />
              ))}
            </div>
          </div>
          <Skeleton className="mt-6 h-3 w-52" />
        </div>
      </footer>
    );
  }

  return (
    <footer className="w-full border-t border-border/80 bg-card/40 backdrop-blur">
      <div className="px-10 py-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <h3 className="text-lg font-bold text-primary">{dict.logo}</h3>
            <p className="text-start text-sm text-muted-foreground">
              {dict.description}
            </p>
          </div>
          <SocialLinks items={socialLinksData} />
        </div>
        <div className="mt-6 text-start text-xs text-muted-foreground">
          {dict.rights}
        </div>
      </div>
    </footer>
  );
}
