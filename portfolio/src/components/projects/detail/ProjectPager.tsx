import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Project } from "@/data";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useI18n } from "@/lib/i18n";
import { useLocalizedContent } from "@/lib/localize";

interface ProjectPagerProps {
  prev: Project | null;
  next: Project | null;
}

/** Previous / next project navigation. */
export function ProjectPager({ prev, next }: ProjectPagerProps) {
  const { tr } = useI18n();
  if (!prev && !next) return null;

  return (
    <section className="section-y border-t border-border">
      <SectionHeading title={tr("project.detail.continue")} />
      <div className="grid gap-6 md:grid-cols-2">
        {prev && <PagerCard project={prev} direction="prev" />}
        {next && <PagerCard project={next} direction="next" />}
      </div>
    </section>
  );
}

function PagerCard({ project, direction }: { project: Project; direction: "prev" | "next" }) {
  const { tr } = useI18n();
  const { projectTitle } = useLocalizedContent();
  const isNext = direction === "next";

  return (
    <Link
      to="/projects/$id"
      params={{ id: project.id }}
      className={`surface-card-interactive pad-card md:only:col-span-2 ${isNext ? "text-end" : ""}`}
    >
      <div className={isNext ? "flex flex-col items-end" : ""}>
        <div className="type-micro mb-2 flex items-center gap-2 text-primary">
          {isNext ? (
            <>
              {tr("project.detail.next")} <ArrowRight className="size-3 rtl:rotate-180" />
            </>
          ) : (
            <>
              <ArrowLeft className="size-3 rtl:rotate-180" /> {tr("project.detail.prev")}
            </>
          )}
        </div>
        <h3 className="type-h3 text-card-foreground">{projectTitle(project)}</h3>
      </div>
    </Link>
  );
}
