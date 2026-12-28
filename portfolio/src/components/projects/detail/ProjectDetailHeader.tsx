import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { Project } from "@/data";
import { Tag } from "@/components/ui/Tag";
import { useI18n } from "@/lib/i18n";
import { useLocalizedContent } from "@/lib/localize";

/** Breadcrumb + title block at the top of a project detail page. */
export function ProjectDetailHeader({ project }: { project: Project }) {
  const { tr } = useI18n();
  const L = useLocalizedContent();

  return (
    <>
      <div className="mb-8">
        <Link
          to="/projects"
          className="type-label group inline-flex min-h-10 items-center gap-2 text-foreground/60 transition-colors hover:text-primary"
        >
          <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1 rtl:rotate-180" />
          {tr("project.detail.back")}
        </Link>
      </div>

      <header className="mb-10 md:mb-12">
        <div className="mb-4 flex flex-wrap gap-2">
          <Tag>{L.projectCategory(project)}</Tag>
          <Tag className="border-border bg-foreground/5 text-foreground/70">
            {L.projectType(project)}
          </Tag>
          {project.status && (
            <Tag className="border-border bg-foreground/5 text-foreground/70">
              {L.projectStatus(project)}
            </Tag>
          )}
          {L.projectBadges(project).map((badge) => (
            <Tag key={badge} className="border-border bg-foreground/5 text-foreground/70">
              {badge}
            </Tag>
          ))}
        </div>

        <h1 className="type-h1 mb-4">{L.projectTitle(project)}</h1>

        <p className="type-lead max-w-3xl text-foreground/80">{L.projectDescription(project)}</p>
      </header>
    </>
  );
}
