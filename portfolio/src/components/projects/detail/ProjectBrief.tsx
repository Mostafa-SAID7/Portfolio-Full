import type { Project } from "@/data";
import { ProjectStatus, useProjectStatus } from "@/components/projects/ProjectStatus";
import { Tag } from "@/components/ui/Tag";
import { useI18n } from "@/lib/i18n";
import { useLocalizedContent } from "@/lib/localize";

/** Sticky summary of the work. Shows only what the dashboard really holds. */
export function ProjectBrief({ project }: { project: Project }) {
  const { tr } = useI18n();
  const L = useLocalizedContent();
  const status = useProjectStatus(project);
  const badges = L.projectBadges(project);

  const rows = [
    { label: tr("project.detail.client"), value: L.projectClient(project) },
    { label: tr("project.detail.type"), value: L.projectType(project) },
    { label: tr("project.detail.category"), value: L.projectCategory(project) },
    { label: tr("project.detail.db"), value: L.projectDatabase(project) },
    { label: tr("project.detail.status"), value: status && <ProjectStatus project={project} /> },
  ].filter((row) => row.value);

  return (
    <aside className="surface-card pad-card lg:sticky lg:top-24 lg:col-span-5 lg:self-start xl:col-span-4 xl:col-start-9">
      <h2 className="type-h3 mb-3">{tr("project.detail.brief")}</h2>
      <dl className="divide-y divide-border">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-6 py-3">
            <dt className="type-body-sm text-muted-foreground">{row.label}</dt>
            <dd className="type-control text-end text-card-foreground">{row.value}</dd>
          </div>
        ))}
      </dl>
      {badges.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          {badges.map((badge) => (
            <Tag key={badge}>{badge}</Tag>
          ))}
        </div>
      )}
    </aside>
  );
}
