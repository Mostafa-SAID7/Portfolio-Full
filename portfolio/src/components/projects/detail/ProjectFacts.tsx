import type { Project } from "@/data";
import { useI18n } from "@/lib/i18n";
import { useLocalizedContent } from "@/lib/localize";

/** Facts and figures written in the dashboard; hidden when there are none. */
export function ProjectFacts({ project }: { project: Project }) {
  const { tr } = useI18n();
  const facts = useLocalizedContent().projectMetrics(project);
  if (facts.length === 0) return null;

  return (
    <dl
      aria-label={tr("project.detail.facts")}
      className="mt-6 grid grid-cols-2 gap-px overflow-hidden surface-card bg-border sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]"
    >
      {facts.map((fact) => (
        <div
          key={fact.label}
          className="flex flex-col gap-1 bg-card pad-card max-sm:last:odd:col-span-2"
        >
          <dt className="type-meta text-muted-foreground">{fact.label}</dt>
          <dd className="type-h4 text-card-foreground">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
