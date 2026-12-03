import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading page"
      className="flex flex-col items-center w-full relative py-16 px-6 max-w-6xl mx-auto space-y-16"
    >
      <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-10 items-center py-8">
        <Skeleton variant="circle" className="w-64 h-64 mx-auto" />
        <div className="space-y-4">
          <Skeleton variant="title" className="h-12 w-3/4" />
          <Skeleton variant="text" className="h-6 w-1/2" />
          <Skeleton variant="text" className="h-24 w-full" />
          <div className="flex gap-3 pt-2">
            <Skeleton variant="pill" className="h-11 w-36" />
            <Skeleton variant="pill" className="h-11 w-36" />
          </div>
        </div>
      </div>

      <Skeleton variant="card" className="h-64 w-full rounded-3xl" />
      <Skeleton variant="card" className="h-80 w-full rounded-3xl" />
    </div>
  );
}
