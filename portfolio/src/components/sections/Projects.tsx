import { ContentGate } from "@/components/ui/ContentGate";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { ProjectGridSkeleton } from "@/components/ui/Skeletons";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useI18n } from "@/lib/i18n";
import { portfolioProjectsQuery, usePortfolioProjects } from "@/lib/content";

/** The first three projects, in the same card the projects page uses. */
export function Projects() {
  const { tr } = useI18n();
  // Live content from the PortfolioAPI (empty while loading/offline — the
  // bundled src/data catalog is never used as a runtime fallback).
  const featuredWorks = usePortfolioProjects().slice(0, 3);

  return (
    <section id="works" className="section-shell section-y scroll-mt-24 select-none">
      <div className="container-page">
        <SectionHeading title={tr("works.title")} />
        <ContentGate query={portfolioProjectsQuery} fallback={<ProjectGridSkeleton count={3} />}>
          <div className="grid gap-6 sm:grid-cols-2 sm:max-lg:[&>:last-child:nth-child(odd)]:col-span-2 lg:grid-cols-3">
            {featuredWorks.map((project, index) => (
              <ProjectCard key={project.id} project={project} index={index} priority={false} />
            ))}
          </div>
        </ContentGate>
      </div>
    </section>
  );
}
