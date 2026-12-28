import type { Project } from "@/data";
import { useI18n } from "@/lib/i18n";
import { useLocalizedContent } from "@/lib/localize";
import { cn } from "@/lib/utils";

/** The status written in the dashboard, else "Live" for a project with a site. */
export function useProjectStatus(project: Project): string {
  const { tr } = useI18n();
  const { projectStatus } = useLocalizedContent();
  return projectStatus(project) || (project.live !== "#" ? tr("project.detail.status.live") : "");
}

/** Status word with a coloured dot; renders nothing when there is no status. */
export function ProjectStatus({ project, className }: { project: Project; className?: string }) {
  const status = useProjectStatus(project);
  if (!status) return null;
  const inProgress = project.status === "In Progress";

  return (
    <span className={cn("type-meta inline-flex items-center gap-2 text-foreground/70", className)}>
      <span
        aria-hidden
        className={cn("size-2 rounded-full", inProgress ? "bg-amber-500" : "bg-emerald-500")}
      />
      {status}
    </span>
  );
}
