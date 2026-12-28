/**
 * Loading skeletons that mirror the real layouts 1:1 so swapping in the
 * content causes zero layout shift.
 */

function Bar({ className = "" }: { className?: string }) {
  return <div className={`skeleton-shimmer rounded-md ${className}`} />;
}

function ProjectCardSkeleton() {
  return (
    <div className="surface-card pad-card flex h-full flex-col">
      <div className={"skeleton-shimmer aspect-[16/10] rounded-xl"} />
      <div className="flex flex-1 flex-col gap-4 pt-5">
        <Bar className="h-5 w-2/3" />
        <div className="space-y-2">
          <Bar className="h-3 w-full" />
          <Bar className="h-3 w-4/5" />
        </div>
        <div className="flex gap-2">
          <Bar className="h-6 w-16 rounded-xl" />
          <Bar className="h-6 w-20 rounded-xl" />
        </div>
        <div className="flex gap-2">
          <Bar className="h-6 w-14" />
          <Bar className="h-6 w-14" />
          <Bar className="h-6 w-14" />
        </div>
        <div className="mt-auto flex items-center justify-between border-t border-border/60 pt-4">
          <Bar className="h-4 w-24" />
          <div className="flex gap-2">
            <Bar className="size-10 rounded-xl" />
            <Bar className="size-10 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ProjectRowSkeleton() {
  return (
    <div className="surface-card pad-card grid grid-cols-1 gap-5 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-center">
      <div className="skeleton-shimmer h-36 rounded-xl" />
      <div className="space-y-3">
        <Bar className="h-5 w-1/2" />
        <Bar className="h-3 w-full" />
        <Bar className="h-3 w-3/4" />
        <div className="flex gap-2">
          <Bar className="h-6 w-16" />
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
          <Bar className="h-9 w-2/3" />
          <Bar className="h-4 w-full" />
          <Bar className="h-4 w-5/6" />
          <div className="flex gap-2 pt-2">
            <Bar className="h-7 w-20 rounded-xl" />
            <Bar className="h-7 w-24 rounded-xl" />
            <Bar className="h-7 w-16 rounded-xl" />
          </div>
          <div className="grid gap-4 pt-6 sm:grid-cols-3">
            <Bar className="h-24 rounded-2xl" />
            <Bar className="h-24 rounded-2xl" />
            <Bar className="h-24 rounded-2xl" />
          </div>
          <div className="skeleton-shimmer aspect-[16/10] rounded-2xl lg:w-2/3" />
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
