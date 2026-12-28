import { Link } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, Globe } from "lucide-react";
import type { Project } from "@/data";
import { GithubIcon as Github } from "@/components/ui/BrandIcons";
import { ProjectStatus } from "@/components/projects/ProjectStatus";
import { useI18n } from "@/lib/i18n";
import { useLocalizedContent } from "@/lib/localize";
import { projectLinkKind } from "@/lib/project-text";

/** Back link, title, summary and the project's links. */
export function ProjectDetailHeader({ project }: { project: Project }) {
  const { tr } = useI18n();
  const L = useLocalizedContent();
  const linkKind = projectLinkKind(project.github);

  return (
    <>
      <Link
        to="/projects"
        className="type-label group mb-6 inline-flex min-h-10 items-center gap-2 text-foreground/60 transition-colors hover:text-primary"
      >
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1 rtl:rotate-180 rtl:group-hover:translate-x-1" />
        {tr("project.detail.back")}
      </Link>

      <header className="mb-8 grid gap-6 md:mb-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-12">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="type-micro text-primary">{L.projectCategory(project)}</span>
            <ProjectStatus project={project} />
          </div>
          <h1 className="type-h1 mb-4">{L.projectTitle(project)}</h1>
          <p className="type-lead max-w-3xl text-foreground/80">{L.projectDescription(project)}</p>
        </div>

        <div className="btn-row sm:justify-start lg:w-auto lg:flex-col lg:items-stretch">
          {project.live !== "#" && (
            <a href={project.live} target="_blank" rel="noopener noreferrer" className="btn-accent">
              <ExternalLink className="size-4 rtl:-scale-x-100" />
              {tr("project.detail.visit")}
            </a>
          )}
          {project.github && linkKind && (
            <a
              href={project.github}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-surface"
            >
              {linkKind === "source" ? <Github className="size-4" /> : <Globe className="size-4" />}
              {tr(`project.detail.${linkKind}`)}
            </a>
          )}
        </div>
      </header>
    </>
  );
}
