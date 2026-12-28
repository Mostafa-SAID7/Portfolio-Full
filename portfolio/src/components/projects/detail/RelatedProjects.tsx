import type { Project } from "@/data";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useI18n } from "@/lib/i18n";

/** Grid of related projects shown below the case study. */
export function RelatedProjects({ projects }: { projects: Project[] }) {
  const { tr } = useI18n();
  if (projects.length === 0) return null;

  return (
    <section className="section-y mt-12 border-t border-border md:mt-16">
      <SectionHeading title={tr("project.detail.related")} />
      <div className="grid gap-6 sm:grid-cols-2 sm:max-lg:[&>:last-child:nth-child(odd)]:col-span-2 lg:grid-cols-3">
        {projects.map((item, index) => (
          <ProjectCard key={item.id} project={item} index={index} priority={false} />
        ))}
      </div>
    </section>
  );
}
