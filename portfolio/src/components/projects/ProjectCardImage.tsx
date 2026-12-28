import type { Project } from "@/data";
import { SmartImage } from "@/components/ui/SmartImage";
import { IMAGE_SIZES } from "@/lib/image";
import { cn } from "@/lib/utils";

interface ProjectCardImageProps {
  project: Project;
  compact?: boolean;
  priority?: boolean;
}

/** Edge-to-edge cover shared by the grid card and the list row. */
export function ProjectCardImage({
  project,
  compact = false,
  priority = false,
}: ProjectCardImageProps) {
  return (
    <SmartImage
      src={project.image}
      // The card's heading already names the project.
      alt=""
      width={compact ? 280 : 384}
      height={compact ? 158 : 216}
      sizes={compact ? IMAGE_SIZES.thumb : IMAGE_SIZES.card}
      priority={priority}
      fallbackStyle={project.gradient}
      className={cn(
        "aspect-video w-full border-border",
        compact ? "border-b sm:aspect-auto sm:h-full sm:border-e sm:border-b-0" : "border-b",
      )}
      imgClassName="absolute inset-0 object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
    />
  );
}
