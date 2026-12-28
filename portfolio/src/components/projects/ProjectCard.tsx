import { m as motion, useReducedMotion } from "framer-motion";
import type { Project } from "@/data";
import { useLocalizedContent } from "@/lib/localize";
import { layoutTransition } from "@/lib/motion";
import { ProjectCardImage } from "./ProjectCardImage";
import { ProjectExternalLinks, ProjectTitleLink } from "./ProjectLinks";
import { ProjectRow } from "./ProjectRow";
import { ProjectStatus } from "./ProjectStatus";
import { TechStackPreview } from "./TechStackPreview";
import type { ProjectView } from "./types";

interface ProjectCardProps {
  project: Project;
  index: number;
  view?: ProjectView;
  /** Load the cover eagerly; only for cards that are above the fold. */
  priority?: boolean;
}

/** Project entry — renders as a grid card or delegates to the list row. */
export function ProjectCard({
  project,
  index,
  view = "grid",
  priority = index < 3,
}: ProjectCardProps) {
  const { projectCategory, projectDescription } = useLocalizedContent();
  const reduce = useReducedMotion();

  if (view === "list") return <ProjectRow project={project} index={index} />;

  return (
    <motion.article
      layout
      initial={reduce ? { opacity: 1 } : { opacity: 0, y: 16, scale: 0.98 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
      transition={{
        duration: 0.35,
        delay: reduce ? 0 : Math.min(index, 6) * 0.04,
        layout: layoutTransition(reduce),
      }}
      className="group relative flex h-full flex-col overflow-hidden surface-card-interactive"
    >
      <ProjectCardImage project={project} priority={priority} />

      <div className="flex flex-1 flex-col gap-3 pad-card">
        <div className="flex items-center justify-between gap-3">
          <span className="type-micro text-primary">{projectCategory(project)}</span>
          <ProjectStatus project={project} />
        </div>

        <ProjectTitleLink project={project} />
        <p className="type-body line-clamp-3 text-card-foreground/80">
          {projectDescription(project)}
        </p>

        <div className="mt-auto flex items-end justify-between gap-3 pt-3">
          <TechStackPreview techs={project.tech} limit={2} />
          <ProjectExternalLinks project={project} />
        </div>
      </div>
    </motion.article>
  );
}
