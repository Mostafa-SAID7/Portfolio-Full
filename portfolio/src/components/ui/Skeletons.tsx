/**
 * Loading skeletons that mirror the real layouts 1:1 so swapping in the
 * content causes zero layout shift.
 */

function Bar({ className = "" }: { className?: string }) {
  return <div className={`skeleton-shimmer rounded-md ${className}`} />;
}

function ProjectCardSkeleton() {
  return (
    <div className="surface-card flex h-full flex-col overflow-hidden">
      <div className="skeleton-shimmer aspect-video" />
      <div className="flex flex-1 flex-col gap-3 pad-card">
        <Bar className="h-3 w-20" />
        <Bar className="h-6 w-2/3" />
        <div className="space-y-2">
          <Bar className="h-3 w-full" />
          <Bar className="h-3 w-full" />
          <Bar className="h-3 w-3/5" />
        </div>
        <div className="mt-auto flex items-end justify-between pt-3">
          <div className="flex gap-2">
            <Bar className="h-6 w-14" />
            <Bar className="h-6 w-14" />
          </div>
          <Bar className="size-10 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

function ProjectRowSkeleton() {
  return (
    <div className="surface-card grid grid-cols-1 overflow-hidden sm:grid-cols-[240px_minmax(0,1fr)] lg:grid-cols-[280px_minmax(0,1fr)]">
      <div className="skeleton-shimmer aspect-video sm:aspect-auto" />
      <div className="space-y-3 pad-card">
        <Bar className="h-3 w-24" />
        <Bar className="h-6 w-1/2" />
        <Bar className="h-3 w-full" />
        <Bar className="h-3 w-3/4" />
        <div className="flex gap-2 pt-2">
          <Bar className="h-6 w-16" />
          <Bar className="h-6 w-16" />
        </div>
      </div>
    </div>
  );
}

export function ProjectGridSkeleton({
  count = 6,
  view = "grid",
}: {
  count?: number;
  view?: "grid" | "list";
}) {
  const items = Array.from({ length: count });

  if (view === "list") {
    return (
      <div className="flex flex-col gap-4" aria-hidden>
        {items.map((_, i) => (
          <ProjectRowSkeleton key={i} />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {items.map((_, i) => (
        <ProjectCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function ProjectDetailSkeleton() {
  return (
    <div className="flex min-h-screen flex-col bg-background" aria-hidden>
      <div className="nav-offset page-gutter">
        <div className="container-page space-y-6 pt-8">
          <Bar className="h-3 w-24" />
          <Bar className="h-10 w-2/3" />
          <Bar className="h-4 w-full max-w-3xl" />
          <Bar className="h-4 w-5/6 max-w-2xl" />
          <div className="skeleton-shimmer aspect-[16/10] rounded-2xl lg:aspect-video" />
          <Bar className="h-24 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="flex min-h-screen flex-col bg-background" aria-hidden>
      <div className="nav-offset page-gutter">
        <div className="container-page">
          <div className="section-y-sm flex flex-col items-center gap-4">
            <Bar className="h-7 w-40 rounded-xl" />
            <Bar className="h-14 w-2/3" />
            <Bar className="h-4 w-1/2" />
          </div>
          <div className="section-y-sm grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <Bar className="h-40 rounded-2xl" />
            <Bar className="h-40 rounded-2xl" />
            <Bar className="h-40 rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
