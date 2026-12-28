import { Check } from "lucide-react";
import type { Project } from "@/data";
import { TechStack } from "@/components/ui/TechStack";
import { useI18n } from "@/lib/i18n";
import { useLocalizedContent } from "@/lib/localize";

/** What the site does and what it is built with. */
export function ProjectContent({ project }: { project: Project }) {
  const { tr } = useI18n();
  const features = useLocalizedContent().projectFeatures(project);

  return (
    <div className="space-y-10 md:space-y-12 lg:col-span-7">
      {features.length > 0 && (
        <section>
          <h2 className="type-h2 mb-5">{tr("project.detail.features")}</h2>
          <ul className="divide-y divide-border border-y border-border">
            {features.map((feature) => (
              <li key={feature} className="type-lead flex gap-4 py-4 text-foreground/85">
                <Check aria-hidden className="mt-1 size-5 shrink-0 text-primary" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {project.tech.length > 0 && (
        <section>
          <h2 className="type-h2 mb-5">{tr("project.detail.tech")}</h2>
          <TechStack techs={project.tech} />
        </section>
      )}
    </div>
  );
}
