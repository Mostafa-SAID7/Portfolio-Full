import type { Project } from "./projects";

/** Related projects from the same API list (category, then shared tech). */
export function getRelatedProjects(project: Project, all: Project[], limit = 3): Project[] {
  const sameCategory = all.filter((p) => p.id !== project.id && p.category === project.category);
  if (sameCategory.length >= limit) return sameCategory.slice(0, limit);

  const sharesTech = all.filter(
    (p) =>
      p.id !== project.id &&
      p.category !== project.category &&
      p.tech.some((t) => project.tech.includes(t)),
  );
  return [...sameCategory, ...sharesTech].slice(0, limit);
}
