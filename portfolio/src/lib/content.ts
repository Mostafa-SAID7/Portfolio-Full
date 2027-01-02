/**
 * Centralized content layer: the portfolio renders projects, skills and career
 * credentials exclusively from the PortfolioAPI (`/api/v1/public/*`).
 * Presentation fields come from the API when present; otherwise generic defaults.
 * NO lookup into old static `src/data` catalogs (#39).
 *
 * Every fetcher REJECTS when the API cannot be reached. An outage must never
 * look like an empty portfolio: React Query would keep the empty list as fresh
 * data, real project pages would answer 404 and the sitemap would drop them.
 */
import { useQuery } from "@tanstack/react-query";
import { apiOrigin } from "@/lib/api-origin";
import { PLACEHOLDER_COVER } from "@/lib/image";
import { splitProjectText } from "@/lib/project-text";
import type { CredentialItem, CredentialTab, Project, ProjectArabic } from "@/data";
import type { SkillIcon } from "@/data/skills";

// SSR: 2 s max, so a slow API never holds back the document (the browser asks
// again after hydration). Browser: long enough for the API's own cold start.
const FETCH_TIMEOUT_MS = typeof window === "undefined" ? 2_000 : 15_000;
// The sitemap is read by crawlers, which can wait for the API to wake up.
const CRAWLER_TIMEOUT_MS = 20_000;
const STALE_TIME_MS = 5 * 60 * 1_000; // 5 min — matches router.tsx defaultOptions

interface ApiMetric {
  labelEn: string;
  labelAr: string;
  value: string;
}

interface ApiProject {
  id: number;
  slug: string | null;
  // Bilingual title/description (API v2 schema)
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  imageUrl: string | null;
  technologies: string[];
  githubUrl: string | null;
  liveUrl: string | null;
  featured: boolean;
  order: number;
  isActive: boolean;
  categoryEn: string | null;
  categoryAr: string | null;
  clientEn: string | null;
  clientAr: string | null;
  typeEn: string | null;
  typeAr: string | null;
  databaseEn: string | null;
  databaseAr: string | null;
  statusEn: string | null;
  statusAr: string | null;
  badgesEn: string[] | null;
  badgesAr: string[] | null;
  metricsEn: ApiMetric[] | null;
  metricsAr: ApiMetric[] | null;
  gradient: string | null;
}

interface ApiCategory {
  id: number;
  // Bilingual schema (API v2). `nameEn` is the canonical name echoed on every
  // project's `categoryEn`, so filter chips must compare with it.
  nameEn: string;
  nameAr: string;
  order: number;
  isActive: boolean;
}

interface ApiSkill {
  id: number;
  // Bilingual schema (API v2) — the old single-`name`/`category` fields no
  // longer exist on the wire, which silently emptied the skills page.
  nameEn: string;
  nameAr: string;
  categoryEn: string;
  categoryAr: string;
  proficiency: number;
  order: number;
  isActive: boolean;
}

interface ApiCredential {
  id: number;
  tab: string;
  year: string;
  periodEn: string;
  periodAr: string;
  titleEn: string;
  titleAr: string;
  orgEn: string;
  orgAr: string;
  locationEn: string;
  locationAr: string;
  summaryEn: string;
  summaryAr: string;
  highlightsEn: string[];
  highlightsAr: string[];
  stack: string[];
  credentialId: string | null;
  statusEn: string | null;
  statusAr: string | null;
  featured: boolean;
  order: number;
  isActive: boolean;
}

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}
const contentMemoryCache = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL_MS = 60_000;

async function fetchFromApi<T>(url: string, timeoutMs: number): Promise<T[]> {
  try {
    const response = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`API returned ${response.status}`);
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error("API did not return a list");
    contentMemoryCache.set(url, { data, timestamp: Date.now() });
    return data as T[];
  } catch (error) {
    console.error(`[content] Failed to fetch ${url}:`, error);
    throw error;
  }
}

/** A list from the public API. Rejects when there is no answer and no cached copy. */
async function getList<T>(path: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<T[]> {
  const url = `${apiOrigin()}/api/v1/public/${path}`;
  const cached = contentMemoryCache.get(url) as CacheEntry<T[]> | undefined;
  const now = Date.now();

  if (cached) {
    // If fresh, return immediately (0ms)
    if (now - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }
    // If stale, return stale data immediately and revalidate in background
    // (SWR). A failed refresh is already logged and keeps the last good copy.
    void fetchFromApi<T>(url, timeoutMs).catch(() => undefined);
    return cached.data;
  }

  // Cold cache: fetch and await
  return fetchFromApi<T>(url, timeoutMs);
}

/** The Arabic side of a project; blank fields are left out so callers can fall back. */
function toArabicProject(dto: ApiProject): ProjectArabic {
  const featuredOnly = dto.featured && !dto.badgesEn?.length;
  const badges = dto.badgesAr?.length ? dto.badgesAr : featuredOnly ? ["مميز"] : null;
  const metrics = dto.metricsAr?.length ? dto.metricsAr : dto.metricsEn;
  const ar: ProjectArabic = {};
  if (dto.titleAr) ar.title = dto.titleAr;
  const { summary, features } = splitProjectText(dto.descriptionAr);
  if (summary) ar.description = summary;
  if (features.length) ar.features = features;
  if (dto.categoryAr) ar.category = dto.categoryAr;
  if (dto.clientAr) ar.client = dto.clientAr;
  if (dto.typeAr) ar.type = dto.typeAr;
  if (dto.databaseAr) ar.database = dto.databaseAr;
  if (dto.statusAr) ar.status = dto.statusAr;
  if (badges?.length) ar.badges = badges;
  if (metrics?.length) {
    ar.metrics = metrics.map((m) => ({ label: m.labelAr || m.labelEn, value: m.value }));
  }
  return ar;
}

/** API project → portfolio Project. Bilingual API fields (v2 schema). */
function toPortfolioProject(dto: ApiProject): Project {
  const { summary, features } = splitProjectText(dto.descriptionEn ?? dto.descriptionAr);
  const draft = {
    id: dto.slug || `api-${dto.id}`,
    apiId: dto.id,
    // English is canonical (filters, sorting, SEO); `ar` carries the Arabic copy.
    ar: toArabicProject(dto),
    title: dto.titleEn ?? dto.titleAr ?? "",
    description: summary,
    features: features.length ? features : undefined,
    category: ((dto.categoryEn ?? dto.categoryAr) as Project["category"]) || "Other",
    type: ((dto.typeEn ?? dto.typeAr) as Project["type"]) || "Self",
    tech: dto.technologies ?? [],
    live: dto.liveUrl || "#",
    client: dto.clientEn ?? dto.clientAr ?? undefined,
    database: dto.databaseEn ?? dto.databaseAr ?? undefined,
    status: ((dto.statusEn ?? dto.statusAr) as Project["status"]) ?? undefined,
    badges: dto.badgesEn?.length ? dto.badgesEn : dto.featured ? ["Featured"] : undefined,
    github: dto.githubUrl ?? undefined,
    image: dto.imageUrl ?? PLACEHOLDER_COVER,
    metrics: dto.metricsEn?.length
      ? dto.metricsEn.map((m) => ({ label: m.labelEn ?? m.labelAr ?? "", value: m.value }))
      : undefined,
    gradient: dto.gradient ?? undefined,
  };
  return draft as Project;
}

export async function fetchPortfolioProjects(): Promise<Project[]> {
  const data = await getList<ApiProject>("projects");
  return data.filter(Boolean).map(toPortfolioProject);
}

/** The same list for `/sitemap.xml`, waiting through an API cold start. */
export async function fetchProjectsForSitemap(): Promise<Project[]> {
  const data = await getList<ApiProject>("projects", CRAWLER_TIMEOUT_MS);
  return data.filter(Boolean).map(toPortfolioProject);
}

/**
 * Build a lookup map from a project list for O(1) resolution by either the
 * slug or the legacy `api-<id>` fallback identifier. Call this once per list
 * reference and cache the result rather than calling resolvePortfolioProject
 * repeatedly on the same list (fix for PORTFOLIO-M2).
 */
export function buildProjectMap(list: Project[]): Map<string, Project> {
  const map = new Map<string, Project>();
  for (const p of list) {
    if (p.id) map.set(p.id, p);
    if (p.apiId != null) map.set(`api-${p.apiId}`, p);
  }
  return map;
}

/** Resolve a public project link. `id` is the route param, already decoded by the router. */
export function resolvePortfolioProject(list: Project[], id: string): Project | undefined {
  // Build on demand (callers that render a single project detail page call
  // this once; the map cost is negligible vs. SSR fetch latency).
  const map = buildProjectMap(list);
  return map.get(id);
}

const ICON_BY_KEYWORD: ReadonlyArray<readonly [keyword: string, icon: SkillIcon]> = [
  ["front", "frontend"],
  ["back", "backend"],
  ["language", "backend"],
  ["framework", "backend"],
  ["database", "database"],
  ["architect", "architecture"],
  ["real-time", "realtime"],
  ["realtime", "realtime"],
  ["devops", "devops"],
  ["cloud", "devops"],
  ["security", "security"],
  ["testing", "security"],
];

function iconForCategory(category?: string | null): SkillIcon {
  if (!category || typeof category !== "string") return "architecture";
  const lower = category.toLowerCase();
  return ICON_BY_KEYWORD.find(([keyword]) => lower.includes(keyword))?.[1] ?? "architecture";
}

export interface PortfolioSkillGroup {
  title: string;
  /** Arabic category name from the API; empty when the owner left it blank. */
  titleAr: string;
  icon: SkillIcon;
  skills: string[];
}

export async function fetchPortfolioSkillGroups(): Promise<PortfolioSkillGroup[]> {
  const data = await getList<ApiSkill>("skills");
  const groups = new Map<string, Omit<PortfolioSkillGroup, "title">>();
  for (const skill of [...data].sort((a, b) => (a?.order ?? 0) - (b?.order ?? 0))) {
    if (!skill || !skill.isActive) continue;
    // Group by the canonical English category: iconForCategory matches its
    // keyword table against English strings ("front", "database", ...).
    const cat = (typeof skill.categoryEn === "string" ? skill.categoryEn.trim() : "") || "General";
    let group = groups.get(cat);
    if (!group) {
      group = { titleAr: "", icon: iconForCategory(cat), skills: [] };
      groups.set(cat, group);
    }
    group.titleAr ||= skill.categoryAr?.trim() ?? "";
    const name = typeof skill.nameEn === "string" ? skill.nameEn : "";
    if (name) {
      group.skills.push(name);
    }
  }
  return [...groups.entries()].map(([title, group]) => ({ title, ...group }));
}

function toCredentialItem(c: ApiCredential): CredentialItem {
  const draft = {
    id: `api-${c.id}`,
    tab: (c.tab as CredentialTab) || "work",
    year: c.year ?? "",
    period: { en: c.periodEn ?? "", ar: c.periodAr ?? c.periodEn ?? "" },
    title: { en: c.titleEn ?? "", ar: c.titleAr ?? c.titleEn ?? "" },
    org: { en: c.orgEn ?? "", ar: c.orgAr ?? c.orgEn ?? "" },
    location: { en: c.locationEn ?? "", ar: c.locationAr ?? "" },
    summary: { en: c.summaryEn ?? "", ar: c.summaryAr ?? "" },
    highlights: { en: c.highlightsEn ?? [], ar: c.highlightsAr ?? [] },
    stack: c.stack ?? [],
    credentialId: c.credentialId ?? undefined,
    status: c.statusEn ? { en: c.statusEn, ar: c.statusAr ?? c.statusEn } : undefined,
    featured: Boolean(c.featured),
  };
  return draft as CredentialItem;
}

export async function fetchPortfolioCredentials(): Promise<CredentialItem[]> {
  const data = await getList<ApiCredential>("credentials");
  return data.filter(Boolean).map(toCredentialItem);
}

export function usePortfolioProjects(): Project[] {
  const { data } = useQuery({
    queryKey: ["content", "projects"],
    queryFn: fetchPortfolioProjects,
    staleTime: STALE_TIME_MS,
  });
  return data ?? [];
}

export function usePortfolioSkillGroups(): PortfolioSkillGroup[] {
  const { data } = useQuery({
    queryKey: ["content", "skill-groups"],
    queryFn: fetchPortfolioSkillGroups,
    staleTime: STALE_TIME_MS,
  });
  return data ?? [];
}

export interface PortfolioCategory {
  /** English name: what every project's `category` is compared with. */
  name: string;
  nameAr: string;
}

export async function fetchPortfolioCategories(): Promise<PortfolioCategory[]> {
  const data = await getList<ApiCategory>("categories");
  return data
    .filter((c) => c?.isActive && c.nameEn)
    .map((c) => ({ name: c.nameEn, nameAr: c.nameAr ?? "" }));
}

export function usePortfolioCredentials(): CredentialItem[] {
  const { data } = useQuery({
    queryKey: ["content", "credentials"],
    queryFn: fetchPortfolioCredentials,
    staleTime: STALE_TIME_MS,
  });
  return data ?? [];
}

export function usePortfolioCategories(): PortfolioCategory[] {
  const { data } = useQuery({
    queryKey: ["content", "categories"],
    queryFn: fetchPortfolioCategories,
    staleTime: STALE_TIME_MS,
  });
  return data ?? [];
}

export const portfolioProjectsQuery = {
  queryKey: ["content", "projects"] as const,
  queryFn: fetchPortfolioProjects,
  staleTime: STALE_TIME_MS,
};

export const portfolioSkillGroupsQuery = {
  queryKey: ["content", "skill-groups"] as const,
  queryFn: fetchPortfolioSkillGroups,
  staleTime: STALE_TIME_MS,
};

export const portfolioCredentialsQuery = {
  queryKey: ["content", "credentials"] as const,
  queryFn: fetchPortfolioCredentials,
  staleTime: STALE_TIME_MS,
};

export const portfolioCategoriesQuery = {
  queryKey: ["content", "categories"] as const,
  queryFn: fetchPortfolioCategories,
  staleTime: STALE_TIME_MS,
};
