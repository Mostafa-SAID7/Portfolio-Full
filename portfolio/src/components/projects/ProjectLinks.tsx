import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ExternalLink, Globe } from "lucide-react";
import { GithubIcon as Github } from "@/components/ui/BrandIcons";
import type { Project } from "@/data";
import { IconLink } from "@/components/ui/IconLink";
import { useI18n } from "@/lib/i18n";
import { useLocalizedContent } from "@/lib/localize";
import { projectLinkKind } from "@/lib/project-text";

/**
 * Project name linking to its page. The link stretches over the nearest
 * `relative` parent, so the whole card is clickable with a single tab stop.
 */
export function ProjectTitleLink({ project }: { project: Project }) {
  const { projectTitle } = useLocalizedContent();
  return (
    <h3 className="type-h3 text-card-foreground transition-colors group-hover:text-primary">
      <Link
        to="/projects/$id"
        params={{ id: project.id }}
        className="inline-flex w-full items-start justify-between gap-3 outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
      >
        {projectTitle(project)}
        <ArrowUpRight
          aria-hidden
          className="mt-1 size-5 shrink-0 text-foreground/40 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
        />
      </Link>
    </h3>
  );
}

/** Live site and code / brand site icons, above the stretched card link. */
export function ProjectExternalLinks({ project }: { project: Project }) {
  const { tr } = useI18n();
  const { projectTitle } = useLocalizedContent();
  const title = projectTitle(project);
  const kind = projectLinkKind(project.github);
  const hasLive = project.live !== "#";
  if (!hasLive && !kind) return null;

  return (
    <div className="relative z-10 flex shrink-0 items-center gap-2">
      {hasLive && (
        <IconLink href={project.live} label={`${tr("projects.card.live")} ${title}`}>
          <ExternalLink className="size-4 rtl:-scale-x-100" />
        </IconLink>
      )}
      {project.github && kind && (
        <IconLink href={project.github} label={`${tr(`projects.card.${kind}`)} ${title}`}>
          {kind === "source" ? <Github className="size-4" /> : <Globe className="size-4" />}
        </IconLink>
      )}
    </div>
  );
}
