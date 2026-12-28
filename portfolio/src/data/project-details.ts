import type { ContentLocalizer } from "@/lib/localize";
import type { Project } from "./projects";

/**
 * Case-study presentation derived only from the API-backed Project row.
 * No static catalog, category essay templates, or detailOverrides (#41).
 * Long-form CMS fields can return later via the backend.
 */

export interface ProjectHighlight {
  label: string;
  value: string;
  hint?: string;
}

export interface ProjectFeature {
  title: string;
  description: string;
}

export interface ProcessStep {
  phase: string;
  title: string;
  description: string;
}

export interface ProjectDetailContent {
  tagline: string;
  overview: string[];
  challenge: string;
  solution: string;
  features: ProjectFeature[];
  highlights: ProjectHighlight[];
  responsibilities: string[];
  architecture: string[];
  process: ProcessStep[];
  outcomes: string[];
  role: string;
  timeline: string;
  teamSize: string;
  platforms: string[];
}

type Bilingual = readonly [en: string, ar: string];

const typeRole = new Map<string, Bilingual>(
  Object.entries({
    Team: ["Full Stack Engineer (team delivery)", "مهندس Full Stack (ضمن فريق)"],
    Freelance: ["Lead Developer (end-to-end)", "المطور الرئيسي (من البداية للنهاية)"],
    Self: ["Solo Engineer & Designer", "مهندس ومصمم منفرد"],
  }),
);

const typeTeam = new Map<string, Bilingual>(
  Object.entries({
    Team: ["Cross-functional team", "فريق متعدد التخصصات"],
    Freelance: ["Solo, direct with client", "منفرد، مباشرة مع العميل"],
    Self: ["Solo project", "مشروع فردي"],
  }),
);

/** Build detail content exclusively from the API project — no dummy narratives. */
export function getProjectDetail(project: Project, L: ContentLocalizer): ProjectDetailContent {
  const say = ([en, ar]: Bilingual) => L.pick(en, ar);
  const metrics = L.projectMetrics(project);
  const description = L.projectDescription(project);
  const status = L.projectStatus(project);
  const highlights: ProjectHighlight[] = [];
  if (metrics.length) {
    for (const m of metrics) {
      highlights.push({ label: m.label, value: m.value });
    }
  } else {
    if (project.category) {
      highlights.push({ label: say(["Category", "التصنيف"]), value: L.projectCategory(project) });
    }
    if (project.type) {
      highlights.push({ label: say(["Engagement", "نوع العمل"]), value: L.projectType(project) });
    }
    if (status) highlights.push({ label: say(["Status", "الحالة"]), value: status });
  }

  const overview = [
    description ||
      say([
        "No additional case-study narrative is stored for this project yet.",
        "لا توجد تفاصيل إضافية عن هذا المشروع حتى الآن.",
      ]),
  ];

  const architecture = project.tech.length ? project.tech.map((t) => t) : [];

  return {
    tagline: L.projectTitle(project),
    overview,
    challenge: "",
    solution: "",
    features: [],
    highlights,
    responsibilities: [],
    architecture,
    process: [],
    outcomes: L.projectBadges(project),
    role: say(typeRole.get(project.type) ?? ["Engineer", "مهندس"]),
    timeline: project.status === "In Progress" ? say(["Ongoing", "مستمر"]) : status || "—",
    teamSize: say(typeTeam.get(project.type) ?? ["—", "—"]),
    platforms: [say(["Web", "ويب"])],
  };
}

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
