import type { ProjectHighlight } from "@/data/project-details";

/** "At a glance" metric strip. */
export function ProjectHighlights({ highlights }: { highlights: ProjectHighlight[] }) {
  return (
    <div className="mb-10 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-4 md:mb-12">
      {highlights.map((item) => (
        <div key={item.label} className="surface-card pad-card">
          <div className="type-micro mb-2 text-muted-foreground">{item.label}</div>
          <div className="type-h4 text-card-foreground">{item.value}</div>
          {item.hint && (
            <div
              dir="ltr"
              className="type-micro mt-1.5 text-muted-foreground keep-latin normal-case"
            >
              {item.hint}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
