import { m as motion, useReducedMotion } from "framer-motion";
import type { Project } from "@/data";
import { useLocalizedContent } from "@/lib/localize";
import { layoutTransition } from "@/lib/motion";
import { ProjectCardImage } from "./ProjectCardImage";
import { ProjectExternalLinks, ProjectTitleLink } from "./ProjectLinks";
import { ProjectStatus } from "./ProjectStatus";
import { TechStackPreview } from "./TechStackPreview";

interface ProjectRowProps {
  project: Project;
  index: number;
}

/** Horizontal project entry used by the list view. */
export function ProjectRow({ project, index }: ProjectRowProps) {
  const { projectCategory, projectDescription } = useLocalizedContent();
  const reduce = useReducedMotion();

  return (
    <motion.article
      layout
      initial={reduce ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.98 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
      transition={{
        duration: 0.3,
        delay: reduce ? 0 : Math.min(index, 6) * 0.03,
        layout: layoutTransition(reduce),
      }}
      className="group relative grid grid-cols-1 overflow-hidden surface-card-interactive sm:grid-cols-[240px_minmax(0,1fr)] lg:grid-cols-[280px_minmax(0,1fr)]"
    >
      <ProjectCardImage project={project} compact priority={index < 2} />
      <div className="flex min-w-0 flex-col gap-3 pad-card">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="type-micro text-primary">{projectCategory(project)}</span>
          <ProjectStatus project={project} />
        </div>
        <ProjectTitleLink project={project} />
        <p className="type-body line-clamp-2 max-w-3xl text-card-foreground/80">
          {projectDescription(project)}
        </p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-1">
          <TechStackPreview techs={project.tech} limit={5} />
          <ProjectExternalLinks project={project} />
        </div>
      </div>
    </motion.article>
  );
}
