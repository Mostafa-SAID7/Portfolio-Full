import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { m as motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import {
  portfolioProjectsQuery,
  resolvePortfolioProject,
  usePortfolioProjects,
} from "@/lib/content";
import { getRelatedProjects } from "@/data/project-details";
import { PageShell } from "@/components/layout/PageShell";
import { CtaLink } from "@/components/ui/CtaLink";
import { ProjectDetailSkeleton } from "@/components/ui/Skeletons";
import { ProjectDetailHeader } from "@/components/projects/detail/ProjectDetailHeader";
import { ProjectShowcase } from "@/components/projects/detail/ProjectShowcase";
import { ProjectFacts } from "@/components/projects/detail/ProjectFacts";
import { ProjectContent } from "@/components/projects/detail/ProjectContent";
import { ProjectBrief } from "@/components/projects/detail/ProjectBrief";
import { RelatedProjects } from "@/components/projects/detail/RelatedProjects";
import { ProjectPager } from "@/components/projects/detail/ProjectPager";
import { useI18n } from "@/lib/i18n";
import { useLocalizedContent } from "@/lib/localize";
import { arabicTitle, pageSeo, pageTitle } from "@/lib/seo";
import { SITE, absoluteUrl } from "@/lib/site";

export const Route = createFileRoute("/projects/$id")({
  loader: async ({ context, params }) => {
    // Rejects while the API is down, so visitors get the retryable error page
    // and crawlers a 5xx. Only a list we really received can prove a 404.
    const list = await context.queryClient.ensureQueryData(portfolioProjectsQuery);
    const project = resolvePortfolioProject(list, params.id);
    if (!project) throw notFound();
    if (project.id !== params.id) {
      throw redirect({ to: "/projects/$id", params: { id: project.id } });
    }
    return { project };
  },
  head: ({ params, loaderData, match }) => {
    const project = loaderData?.project;
    if (!project) {
      return {
        meta: [
          { title: match.status === "notFound" ? "Project not found" : SITE.name },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const title = pageTitle(project.title);
    const description = project.description;
    const path = `/projects/${params.id}`;

    return pageSeo({
      title,
      description,
      path,
      type: "article",
      image: project.image,
      lang: match.search.lang,
      ar: {
        title: arabicTitle(project.ar?.title || project.title),
        description: project.ar?.description || description,
      },
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "CreativeWork",
          name: project.title,
          description,
          url: absoluteUrl(path),
          creator: { "@type": "Person", name: "Mostafa Samir" },
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
            { "@type": "ListItem", position: 2, name: "Projects", item: absoluteUrl("/projects") },
            { "@type": "ListItem", position: 3, name: project.title, item: absoluteUrl(path) },
          ],
        },
      ],
    });
  },
  component: ProjectDetail,
  notFoundComponent: ProjectNotFound,
  pendingComponent: ProjectDetailSkeleton,
});

function ProjectNotFound() {
  const { tr } = useI18n();
  const { projectTitle } = useLocalizedContent();
  const projects = usePortfolioProjects();

  return (
    <PageShell>
      <div className="flex flex-col items-center section-y-lg text-center">
        <h1 className="mb-8 type-h1 text-foreground">{tr("project.notFound.title")}</h1>
        <CtaLink to="/projects" variant="secondary" withArrow={false}>
          <ArrowLeft className="size-4 rtl:rotate-180" />
          {tr("project.notFound.back")}
        </CtaLink>

        {projects.length > 0 && (
          <div className="mt-12 w-full max-w-2xl text-start">
            <p className="mb-4 text-center type-body text-muted-foreground">
              {tr("project.notFound.suggestions")}
            </p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {projects.slice(0, 8).map((item) => (
                <li key={item.id}>
                  <Link
                    to="/projects/$id"
                    params={{ id: item.id }}
                    className="block rounded-xl border border-border bg-card px-4 py-3 type-control text-card-foreground transition-colors hover:border-accent/50 hover:text-accent"
                  >
                    {projectTitle(item)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </PageShell>
  );
}

function ProjectDetail() {
  const { project } = Route.useLoaderData();
  const projects = usePortfolioProjects();
  const related = getRelatedProjects(project, projects);

  const index = projects.findIndex((item) => item.id === project.id);
  const nextProject = projects[index + 1] ?? null;
  const prevProject = index > 0 ? (projects[index - 1] ?? null) : null;

  return (
    <PageShell contained={false} padded={false} disableOverflowX className="nav-offset page-gutter">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="container-page pt-8"
      >
        <ProjectDetailHeader project={project} />
        <ProjectShowcase project={project} />
        <ProjectFacts project={project} />

        <div className="mt-12 grid grid-cols-1 gap-10 md:mt-16 lg:grid-cols-12">
          <ProjectContent project={project} />
          <ProjectBrief project={project} />
        </div>

        <RelatedProjects projects={related} />
        <ProjectPager prev={prevProject} next={nextProject} />
      </motion.div>
    </PageShell>
  );
}
