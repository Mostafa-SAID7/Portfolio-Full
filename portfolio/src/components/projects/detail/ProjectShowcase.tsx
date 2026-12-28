import type { Project } from "@/data";
import { SmartImage } from "@/components/ui/SmartImage";
import { IMAGE_SIZES } from "@/lib/image";
import { useLocalizedContent } from "@/lib/localize";
import { linkHost } from "@/lib/project-text";

/** The cover in a browser frame, with the site's real address in the bar. */
export function ProjectShowcase({ project }: { project: Project }) {
  const { projectTitle } = useLocalizedContent();
  const host = linkHost(project.live);

  return (
    <figure className="overflow-hidden surface-card">
      <div
        dir="ltr"
        className="grid h-12 grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-border bg-foreground/5 px-4 sm:px-6"
      >
        <div aria-hidden className="flex gap-2">
          <span className="size-3 rounded-full bg-foreground/20" />
          <span className="size-3 rounded-full bg-foreground/20" />
          <span className="size-3 rounded-full bg-foreground/20" />
        </div>
        {host && (
          <span className="keep-latin type-meta max-w-[14rem] truncate rounded-full bg-background px-4 py-1 text-foreground/70 sm:max-w-none">
            {host}
          </span>
        )}
      </div>
      <SmartImage
        src={project.image}
        alt={projectTitle(project)}
        width={1280}
        height={720}
        sizes={IMAGE_SIZES.hero}
        priority
        fallbackStyle={project.gradient}
        className="aspect-[16/10] w-full lg:aspect-video"
        imgClassName="absolute inset-0 object-top"
      />
    </figure>
  );
}
