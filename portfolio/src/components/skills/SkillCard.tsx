import { createElement } from "react";
import type { SkillIcon } from "@/data";
import { useLocalizedContent } from "@/lib/localize";
import { getSkillIcon } from "./skillIcons";

export interface SkillCardProps {
  title: string;
  titleAr?: string;
  icon?: SkillIcon | string;
  skills: string[];
  maxSkills?: number;
  compact?: boolean;
}

/**
 * Reusable skill category card.
 * Used across the full skills catalog and the homepage skills preview.
 */
export function SkillCard({
  title,
  titleAr,
  icon,
  skills,
  maxSkills,
  compact = false,
}: SkillCardProps) {
  const { skillGroupTitle } = useLocalizedContent();

  const displaySkills = maxSkills ? skills.slice(0, maxSkills) : skills;
  const remainingCount = maxSkills && skills.length > maxSkills ? skills.length - maxSkills : 0;

  const Heading = compact ? "h3" : "h2";

  return (
    <div className="surface-card pad-card h-full">
      <div className="mb-5 flex items-center gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-foreground/10 text-primary">
          {createElement(getSkillIcon(icon ?? ""), { className: "size-5" })}
        </div>
        <Heading className="type-h3 text-card-foreground">
          {skillGroupTitle(title, titleAr)}
        </Heading>
      </div>

      <div className="flex flex-wrap gap-2">
        {displaySkills.map((skill) => (
          <span key={skill} dir="ltr" className="keep-latin tech-chip-lg">
            {skill}
          </span>
        ))}
        {remainingCount > 0 && (
          <span dir="ltr" className="tech-chip-lg text-primary">
            +{remainingCount}
          </span>
        )}
      </div>
    </div>
  );
}
