import { X } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { ContentGate } from "@/components/ui/ContentGate";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageIntro } from "@/components/ui/PageIntro";
import { ProjectGridSkeleton } from "@/components/ui/Skeletons";
import { portfolioProjectsQuery } from "@/lib/content";
import { useI18n } from "@/lib/i18n";
import { useProjectsExplorer } from "@/hooks/useProjectsExplorer";
import { ProjectFilterChips } from "./ProjectFilterChips";
import { ProjectsPagination } from "./ProjectsPagination";
import { ProjectsResults } from "./ProjectsResults";
import { ProjectsToolbar } from "./ProjectsToolbar";

/** Full projects browsing experience: search, filters, sorting, pagination. */
export function ProjectsExplorer() {
  const { tr } = useI18n();
  const explorer = useProjectsExplorer();

  return (
    <section className="section-shell nav-offset pb-16">
      <div className="container-page">
        <PageIntro
          eyebrow={tr("projects.index.eyebrow")}
          title={tr("projects.index.title")}
          description={tr("projects.index.desc")}
        />

        <ProjectsToolbar
          searchQuery={explorer.searchQuery}
          onSearchChange={explorer.setSearchQuery}
          sort={explorer.sort}
          onSortChange={explorer.setSort}
          view={explorer.view}
          onViewChange={explorer.setView}
        />

        <ProjectFilterChips
          filter={explorer.filter}
          onChange={explorer.setFilter}
          counts={explorer.counts}
        />

        <ContentGate
          query={portfolioProjectsQuery}
          fallback={<ProjectGridSkeleton count={explorer.perPage} view={explorer.view} />}
        >
          <div className="type-body mb-6 flex min-h-10 flex-wrap items-center justify-between gap-3 text-foreground/90">
            <p>
              {tr("projects.index.showing")}{" "}
              <span className="type-body-strong text-foreground">{explorer.filtered.length}</span>{" "}
              {tr("projects.index.projectsWord")}
              {explorer.totalPages > 1 &&
                ` · ${tr("projects.index.page")} ${explorer.page} / ${explorer.totalPages}`}
            </p>
            {explorer.hasActiveFilters && (
              <button
                onClick={explorer.reset}
                className="type-label pill-step rounded-xl bg-foreground/10 border border-border text-foreground hover:bg-foreground/20 transition-colors"
              >
                <X className="size-3.5 text-primary" />
                {tr("projects.index.reset")}
              </button>
            )}
          </div>

          {explorer.isFiltering ? (
            <ProjectGridSkeleton count={explorer.perPage} view={explorer.view} />
          ) : explorer.paginated.length > 0 ? (
            <>
              <h2 className="sr-only">{tr("projects.index.results")}</h2>
              <ProjectsResults
                projects={explorer.paginated}
                view={explorer.view}
                sort={explorer.sort}
              />
              <ProjectsPagination
                page={explorer.page}
                totalPages={explorer.totalPages}
                onPageChange={explorer.setCurrentPage}
              />
            </>
          ) : (
            <EmptyState
              title={tr("empty.projects.title")}
              message={tr("empty.projects.desc")}
              actionLabel={explorer.hasActiveFilters ? tr("empty.projects.clear") : undefined}
              onAction={explorer.hasActiveFilters ? explorer.reset : undefined}
            />
          )}
        </ContentGate>
      </div>
    </section>
  );
}
