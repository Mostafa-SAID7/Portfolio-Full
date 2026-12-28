import { usePortfolioCategories } from "@/lib/content";
import { useI18n } from "@/lib/i18n";
import { useLocalizedContent } from "@/lib/localize";
import type { ProjectFilter } from "@/hooks/useProjectsExplorer";

interface ProjectFilterChipsProps {
  filter: ProjectFilter;
  onChange: (filter: ProjectFilter) => void;
  counts: Record<string, number>;
}

/**
 * Category chips with per-category result counts. The list comes from the
 * Portfolio API (managed in the dashboard), so a category added, renamed,
 * reordered or hidden there shows up here without a code change.
 */
export function ProjectFilterChips({ filter, onChange, counts }: ProjectFilterChipsProps) {
  const { tr } = useI18n();
  const { categoryName } = useLocalizedContent();
  const categories = usePortfolioCategories();
  const filters: { value: ProjectFilter; label: string }[] = [
    { value: "All", label: tr("projects.index.all") },
    ...categories.map((c) => ({ value: c.name, label: categoryName(c) })),
  ];

  return (
    <div className="mb-6 flex flex-wrap items-center gap-2 sm:gap-2.5 py-1">
      {filters.map(({ value, label }) => (
        <button
          key={value}
          onClick={() => onChange(value)}
          aria-pressed={filter === value}
          className={`type-label pill-step rounded-xl transition-all duration-200 ${
            filter === value
              ? "bg-primary text-primary-foreground shadow-md scale-105"
              : "border border-border bg-foreground/10 text-foreground/90 hover:bg-foreground/20"
          }`}
        >
          {label}
          {counts[value] != null && (
            <span className="type-micro ms-1.5 opacity-80 normal-case" dir="ltr">
              ({counts[value]})
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
