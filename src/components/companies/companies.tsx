"use client";

import { CommonDict } from "@/types/i18n";
import ImageWithFallback from "@/components/ui/image-with-fallback";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { companies } from "@/lib/companies";
import { Skeleton, useSectionReady } from "@/components/ui/skeleton";

export default function Marquee({ dict }: { dict: CommonDict }) {
  const { ref, ready } = useSectionReady<HTMLElement>();
  const isMobile = useIsMobile();
  const groups = isMobile ? [0] : [0, 1];

  if (!ready) {
    return (
      <section
        ref={ref}
        id="companies"
        aria-label="Loading collaborative brands"
        className="w-full py-24"
      >
        <div className="mx-auto mb-12 px-8">
          <Skeleton variant="title" className="mx-auto h-9 w-64" />
        </div>
        <div className="w-full border-y bg-muted/30 py-12">
          <div className="mx-auto flex max-w-6xl items-center justify-center gap-12 overflow-hidden px-8">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton
                key={index}
                className="h-20 w-40 shrink-0 rounded-xl md:h-24 md:w-44"
              />
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="companies" className="py-24 w-full overflow-hidden flex flex-col items-center gap-12 relative">
      <div className="mx-auto px-8 w-full">
        <h2 className="text-3xl font-bold text-center tracking-tight">
          {dict.titles.marquee}
        </h2>
      </div>

      <div className="w-full border-y bg-muted/30 py-12">
        <div className={`w-full relative ${isMobile ? "marquee px-4" : "marquee"}`}>
          <div className="marquee-track py-3">
            {groups.map((groupIndex) => (
              <div key={`group-${groupIndex}`} className="marquee-group">
                {companies.map((company) => (
                  <a
                    key={`${groupIndex}-${company.name}`}
                    href={company.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={company.name}
                    className="shrink-0 flex items-center justify-center h-24 md:h-32 px-4"
                  >
                    {company.logo ? (
                      <div className="relative h-20 w-40 md:h-28 md:w-48">
                        <ImageWithFallback
                          src={company.logo}
                          alt={company.name}
                          fallbackSrc="/placeholders/logo-fallback.svg"
                          className="object-contain grayscale opacity-60 hover:grayscale-0 hover:opacity-100 transition-all duration-500 hover:scale-110"
                          fill
                          loading="eager"
                          unoptimized
                          draggable="false"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    ) : (
                      <span className="text-xl font-bold tracking-tight text-foreground/50 hover:text-foreground transition-colors duration-500 hover:scale-110">
                        {company.name}
                      </span>
                    )}
                  </a>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
