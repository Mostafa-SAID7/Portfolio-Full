import {
  Briefcase,
  CalendarCheck,
  Database,
  ExternalLink,
  Globe,
  MonitorSmartphone,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import { GithubIcon as Github } from "@/components/ui/BrandIcons";
import type { Project } from "@/data";
import type { ProjectDetailContent } from "@/data/project-details";
import { useI18n } from "@/lib/i18n";
import { useLocalizedContent } from "@/lib/localize";

interface ProjectBriefProps {
  project: Project;
  detail: ProjectDetailContent;
  hasLiveSite: boolean;
}

/** Sticky sidebar summarising the engagement and linking out. */
export function ProjectBrief({ project, detail, hasLiveSite }: ProjectBriefProps) {
  const { tr } = useI18n();
  const L = useLocalizedContent();

  return (
    <aside className="lg:sticky lg:top-24 lg:col-span-4 lg:self-start lg:h-fit">
      <div className="surface-card pad-card">
        <div>
          <h2 className="type-h3 mb-6">{tr("project.detail.brief")}</h2>

          <div className="space-y-5">
            {project.client && (
              <BriefRow icon={Briefcase} label={tr("project.detail.client")}>
                {L.projectClient(project)}
              </BriefRow>
            )}

            <BriefRow icon={UserCog} label={tr("project.detail.role")}>
              {detail.role}
            </BriefRow>

            <BriefRow icon={Users} label={tr("project.detail.team")}>
              {detail.teamSize}
            </BriefRow>

            {project.database && (
              <BriefRow icon={Database} label={tr("project.detail.db")}>
                {L.projectDatabase(project)}
              </BriefRow>
            )}

            <BriefRow icon={CalendarCheck} label={tr("project.detail.timeline")}>
              {detail.timeline}
            </BriefRow>

            <BriefRow icon={MonitorSmartphone} label={tr("project.detail.platforms")}>
              {detail.platforms.join(" · ")}
            </BriefRow>

            <BriefRow icon={Globe} label={tr("project.detail.status")}>
              {hasLiveSite ? tr("project.detail.status.live") : tr("project.detail.status.local")}
            </BriefRow>
          </div>

          <div className="mt-8 space-y-3">
            {hasLiveSite && (
              <BriefAction href={project.live} className="btn-accent">
                <ExternalLink className="size-4" />
                {tr("project.detail.visit")}
              </BriefAction>
            )}
            {project.github && (
              <BriefAction href={project.github} className="btn-surface">
                <Github className="size-4" />
                {tr("project.detail.source")}
              </BriefAction>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}

function BriefRow({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-4">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-5" />
      </div>
      <div className="flex flex-col justify-center">
        <div className="type-micro mb-0.5 text-muted-foreground">{label}</div>
        <div className="type-body-strong text-foreground">{children}</div>
      </div>
    </div>
  );
}

function BriefAction({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${className} w-full`}>
      {children}
    </a>
  );
}
