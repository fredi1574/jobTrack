import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="w-full space-y-5 px-4 py-6 md:px-6 md:py-8 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between md:gap-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-4 w-64 max-w-full" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-9 w-36 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-20 rounded-lg" />
          <Skeleton className="h-9 w-36 rounded-lg" />
        </div>
      </div>

      {/* Unified 4-Cell KPI Strip */}
      <div className="border-border/60 divide-border/60 bg-card grid grid-cols-2 divide-x divide-y overflow-hidden rounded-xl border lg:grid-cols-4 lg:divide-y-0">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2 p-4 sm:p-5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-8 w-14" />
            <Skeleton className="h-3 w-28" />
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-4 w-36" />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5">
          <Skeleton className="h-10 w-full rounded-lg sm:h-9 sm:w-64" />
          <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-2.5">
            <Skeleton className="h-10 w-full rounded-lg sm:h-9 sm:w-[175px]" />
            <Skeleton className="h-10 w-full rounded-lg sm:h-9 sm:w-[165px]" />
          </div>
        </div>
      </div>

      {/* 7-Column Application Table */}
      <div className="border-border/70 bg-card overflow-hidden rounded-xl border">
        <div className="bg-muted/40 border-border/60 hidden grid-cols-[36px_minmax(0,2.2fr)_minmax(0,1.2fr)_80px_140px_110px_156px] items-center gap-3 border-b px-4 py-2.5 md:grid">
          <div className="flex justify-center">
            <Skeleton className="size-3.5 rounded" />
          </div>
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-3.5 w-16" />
          <div className="flex justify-center">
            <Skeleton className="h-3.5 w-8" />
          </div>
          <Skeleton className="h-3.5 w-14" />
          <Skeleton className="h-3.5 w-14" />
          <div className="flex justify-end">
            <Skeleton className="h-3.5 w-14" />
          </div>
        </div>

        <div className="divide-border/50 divide-y">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="px-4 py-3">
              {/* Desktop Row Skeleton */}
              <div className="hidden grid-cols-[36px_minmax(0,2.2fr)_minmax(0,1.2fr)_80px_140px_110px_156px] items-center gap-3 md:grid">
                <div className="flex justify-center">
                  <Skeleton className="size-3.5 rounded" />
                </div>
                <div className="flex min-w-0 items-center gap-3">
                  <Skeleton className="size-9 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-36 max-w-full" />
                    <Skeleton className="h-3 w-48 max-w-full" />
                  </div>
                </div>
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-8 w-full rounded-md" />
                <Skeleton className="h-7 w-28 rounded-full" />
                <Skeleton className="h-3.5 w-20" />
                <div className="flex justify-end gap-1">
                  <Skeleton className="size-7 rounded-md" />
                  <Skeleton className="size-7 rounded-md" />
                  <Skeleton className="size-7 rounded-md" />
                  <Skeleton className="size-7 rounded-md" />
                </div>
              </div>

              {/* Mobile Card Skeleton */}
              <div className="space-y-2 md:hidden">
                <div className="flex items-start gap-2.5">
                  <Skeleton className="mt-1 size-4 shrink-0 rounded" />
                  <Skeleton className="size-9 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-44 max-w-full" />
                  </div>
                  <Skeleton className="h-6 w-20 shrink-0 rounded-full" />
                </div>
                <div className="flex items-center justify-between pl-7">
                  <Skeleton className="h-3 w-36" />
                  <Skeleton className="h-3 w-10" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
