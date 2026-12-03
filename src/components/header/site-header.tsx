"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";

import { HeaderDict } from "@/types/i18n";
import { Skeleton, useSectionReady } from "@/components/ui/skeleton";

export default function SiteHeader({ lang, dict }: { lang: string; dict: HeaderDict }) {
  const [open, setOpen] = useState(false);
  const { ref, ready } = useSectionReady<HTMLElement>({ revealOnView: false });
  const NavItems = dict.nav;

  const toggleLang = lang === "en" ? "id" : "en";

  if (!ready) {
    return (
      <header
        ref={ref}
        aria-label="Loading header"
        className="sticky top-0 z-50 w-full border-b border-border/80 bg-background/70 backdrop-blur-xl"
      >
        <div className="mx-auto flex items-center justify-between px-10 py-4">
          <Skeleton className="h-6 w-24" />
          <div className="hidden items-center gap-6 md:flex">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-4 w-16" />
            ))}
            <Skeleton variant="circle" className="ml-4 h-9 w-9" />
          </div>
          <div className="flex items-center gap-2 md:hidden">
            <Skeleton className="h-7 w-10" />
            <Skeleton variant="circle" className="h-9 w-9" />
            <Skeleton className="h-9 w-9 rounded-md" />
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/80 bg-background/70 shadow-[0_10px_32px_rgba(95,58,34,0.08)] backdrop-blur-xl dark:shadow-[0_14px_40px_rgba(0,0,0,0.32)]">
      <div className="mx-auto flex items-center justify-between px-10 py-4">
        <Link href="#home" className="text-lg font-bold tracking-[0.22em] text-primary uppercase" aria-label="Kholik — Back to top">
          {dict.logo}
        </Link>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {NavItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-muted-foreground transition-colors hover:text-primary"
            >
              {item.label}
            </Link>
          ))}
          <div className="flex items-center gap-4 ml-4 border-l pl-4 border-border/50">
            <Link
              href={`/${toggleLang}`}
              prefetch={false}
              className="cursor-pointer text-xs font-bold uppercase hover:text-primary transition-colors"
            >
              {toggleLang}
            </Link>
            <ThemeToggle />
          </div>
        </nav>
        <div className="md:hidden flex items-center gap-2">
          <Link
            href={`/${toggleLang}`}
            prefetch={false}
            className="cursor-pointer text-xs font-bold uppercase px-2 py-1 rounded border border-border/70 hover:bg-accent/70 transition-colors"
          >
            {toggleLang}
          </Link>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="cursor-pointer rounded-md border border-border/70 bg-card/80 p-2 shadow-sm transition-colors hover:bg-accent/70"
            aria-label="Toggle menu"
          >
            {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-border/70 bg-card/95 md:hidden">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4">
            {NavItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-4">
              <div className="flex items-center gap-3">
                <ThemeToggle />
                <span className="text-sm font-medium text-muted-foreground">Theme</span>
              </div>
              <Link
                href={`/${toggleLang}`}
                prefetch={false}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-md border border-border/70 px-3 py-1.5 text-xs font-bold uppercase transition-colors hover:bg-accent/70"
              >
                {toggleLang}
                <span className="text-[10px] font-normal lowercase text-muted-foreground">Language</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
