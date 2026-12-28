import type { LucideIcon } from "lucide-react";

interface DetailSectionHeaderProps {
  icon: LucideIcon;
  title: string;
}

/** Icon + title header shared by every project-detail section. */
export function DetailSectionHeader({ icon: Icon, title }: DetailSectionHeaderProps) {
  return (
    <div className="mb-6 flex items-center gap-4">
      <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-6" />
      </div>
      <h2 className="type-h2">{title}</h2>
    </div>
  );
}
