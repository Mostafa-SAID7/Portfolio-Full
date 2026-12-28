import { useI18n, type Lang } from "@/lib/i18n";
import { categoryAr, projectStatusAr, projectTypeAr, skillGroupAr } from "@/data/ar";
import type { Project } from "@/data";

/** The dashboard stores one word; on its own ("Self") it reads oddly on a page. */
const TYPE_LABELS: Record<string, string> = { Team: "Team project", Self: "Personal project" };

/**
 * Content localisation. Arabic pages show, in order: the Arabic text written in
 * the dashboard, the built-in label for well-known English values, then the
 * English text.
 */
export function contentLocalizer(lang: Lang) {
  const ar = lang === "ar";

  const text = (en: string, arabic?: string, labels?: Record<string, string>) => {
    if (!ar) return en;
    // The dashboard may hold the English word in both fields; a built-in
    // translation is better than repeating it.
    if (arabic && arabic !== en) return arabic;
    return labels?.[en] ?? en;
  };

  return {
    lang,
    isAr: ar,
    /** Pick between an English and an Arabic string. */
    pick: (en: string, arabic?: string) => text(en, arabic),
    projectTitle: (p: Project) => text(p.title, p.ar?.title),
    projectDescription: (p: Project) => text(p.description, p.ar?.description),
    projectFeatures: (p: Project) => (ar && p.ar?.features) || p.features || [],
    projectCategory: (p: Project) => text(p.category, p.ar?.category, categoryAr),
    projectType: (p: Project) =>
      text(ar ? p.type : (TYPE_LABELS[p.type] ?? p.type), p.ar?.type, projectTypeAr),
    projectStatus: (p: Project) => text(p.status ?? "", p.ar?.status, projectStatusAr),
    projectClient: (p: Project) => text(p.client ?? "", p.ar?.client),
    projectDatabase: (p: Project) => text(p.database ?? "", p.ar?.database),
    projectBadges: (p: Project) => (ar && p.ar?.badges) || p.badges || [],
    projectMetrics: (p: Project) => (ar && p.ar?.metrics) || p.metrics || [],
    categoryName: (c: { name: string; nameAr: string }) => text(c.name, c.nameAr, categoryAr),
    skillGroupTitle: (en: string, arabic?: string) => text(en, arabic, skillGroupAr),
  };
}

export type ContentLocalizer = ReturnType<typeof contentLocalizer>;

export function useLocalizedContent(): ContentLocalizer {
  const { lang } = useI18n();
  return contentLocalizer(lang);
}

/**
 * Latin-only strings (tech names, client brands, URLs) keep LTR flow even
 * inside an RTL page, otherwise trailing punctuation jumps to the wrong side.
 */
export const latinProps = { dir: "ltr" as const, className: "keep-latin" };

/** `latinProps` for text that may be either language: only when it is Latin. */
export const latinPropsFor = (text: string) => (/\p{Script=Arabic}/u.test(text) ? {} : latinProps);
