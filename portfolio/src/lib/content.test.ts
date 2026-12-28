import { beforeEach, describe, expect, it, vi } from "vitest";

const API_PROJECT = {
  id: 7,
  slug: "shop",
  titleEn: "Shop",
  titleAr: "متجر",
  descriptionEn: "English description",
  descriptionAr: "وصف عربي",
  technologies: ["React"],
  featured: false,
  categoryEn: "Logistics",
  categoryAr: "لوجستيات",
  typeEn: "Freelance",
  typeAr: "تعاقد",
  statusEn: "Live",
  statusAr: "شغال",
  clientEn: "Acme",
  clientAr: "أكمي",
  badgesEn: ["New"],
  badgesAr: ["جديد"],
  metricsEn: [{ labelEn: "Orders", labelAr: "طلبات", value: "9k" }],
};

function respond(body: unknown, status = 200) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

// The module keeps an in-memory cache, so every test gets its own copy.
async function load() {
  vi.resetModules();
  return import("./content");
}

beforeEach(() => {
  vi.useRealTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("when the API is unavailable", () => {
  it.each([
    "fetchPortfolioProjects",
    "fetchPortfolioSkillGroups",
    "fetchPortfolioCredentials",
    "fetchPortfolioCategories",
  ] as const)("%s fails instead of reporting an empty portfolio", async (name) => {
    vi.stubGlobal("fetch", respond({}, 503));
    const content = await load();
    await expect(content[name]()).rejects.toThrow();
  });

  it("fails on a network error too", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    );
    const { fetchPortfolioProjects } = await load();
    await expect(fetchPortfolioProjects()).rejects.toThrow();
  });

  it("keeps serving the last good copy when a background refresh fails", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", respond([API_PROJECT]));
    const { fetchPortfolioProjects } = await load();
    await fetchPortfolioProjects();

    vi.advanceTimersByTime(61_000);
    vi.stubGlobal("fetch", respond({}, 503));

    expect(await fetchPortfolioProjects()).toHaveLength(1);
    await vi.runAllTimersAsync();
  });

  it("still accepts a genuinely empty list", async () => {
    vi.stubGlobal("fetch", respond([]));
    const { fetchPortfolioProjects } = await load();
    expect(await fetchPortfolioProjects()).toEqual([]);
  });
});

describe("Arabic content from the API", () => {
  it("is kept on projects", async () => {
    vi.stubGlobal("fetch", respond([API_PROJECT]));
    const { fetchPortfolioProjects } = await load();
    const [project] = await fetchPortfolioProjects();
    expect(project?.title).toBe("Shop");
    expect(project?.ar).toMatchObject({
      title: "متجر",
      description: "وصف عربي",
      category: "لوجستيات",
      type: "تعاقد",
      status: "شغال",
      client: "أكمي",
      badges: ["جديد"],
      metrics: [{ label: "طلبات", value: "9k" }],
    });
  });

  it("is kept on skill groups and categories", async () => {
    vi.stubGlobal(
      "fetch",
      respond([
        { id: 1, nameEn: "Kotlin", categoryEn: "Mobile", categoryAr: "موبايل", isActive: true },
      ]),
    );
    const skills = await (await load()).fetchPortfolioSkillGroups();
    expect(skills).toMatchObject([{ title: "Mobile", titleAr: "موبايل", skills: ["Kotlin"] }]);

    vi.stubGlobal(
      "fetch",
      respond([{ id: 1, nameEn: "Logistics", nameAr: "لوجستيات", isActive: true }]),
    );
    const categories = await (await load()).fetchPortfolioCategories();
    expect(categories).toEqual([{ name: "Logistics", nameAr: "لوجستيات" }]);
  });
});

describe("Arabic lists saved on their own", () => {
  it("splits bullet lines into features in each language", async () => {
    vi.stubGlobal(
      "fetch",
      respond([
        { ...API_PROJECT, descriptionEn: "Store.\n• Search", descriptionAr: "متجر.\n• بحث" },
      ]),
    );
    const { fetchPortfolioProjects } = await load();
    const [project] = await fetchPortfolioProjects();
    expect(project).toMatchObject({
      description: "Store.",
      features: ["Search"],
      ar: { description: "متجر.", features: ["بحث"] },
    });
  });

  it("wins over the English metrics and does not need English badges", async () => {
    const metricsAr = [{ labelEn: "Orders", labelAr: "طلبات", value: "٩ آلاف" }];
    vi.stubGlobal("fetch", respond([{ ...API_PROJECT, badgesEn: [], metricsAr }]));
    const [project] = await (await load()).fetchPortfolioProjects();
    expect(project?.ar?.badges).toEqual(["جديد"]);
    expect(project?.ar?.metrics).toEqual([{ label: "طلبات", value: "٩ آلاف" }]);
  });
});

describe("resolvePortfolioProject", () => {
  it("treats a literal percent sign as an unknown project, not a crash", async () => {
    const { resolvePortfolioProject } = await load();
    expect(resolvePortfolioProject([], "100%")).toBeUndefined();
  });
});
