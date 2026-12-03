import { SearchX } from "lucide-react";

export default function NotFoundHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-secondary/70 px-4 py-1 text-xs font-semibold uppercase tracking-[0.28em] text-primary">
        <SearchX className="size-4" />
        404 Not Found
      </div>

      <div className="space-y-2 sm:space-y-3">
        <h1 className="max-w-2xl text-left text-3xl font-black tracking-tight text-foreground sm:text-4xl lg:text-5xl">
          {title}
        </h1>
        <p className="max-w-xl text-left text-sm text-muted-foreground sm:text-base">
          {subtitle}
        </p>
      </div>
    </div>
  );
}
