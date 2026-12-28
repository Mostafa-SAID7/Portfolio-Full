import { describe, expect, it } from "vitest";
import type { Project } from "@/data";
import { contentLocalizer } from "./localize";

const project = {
  id: "shop",
  title: "Shop",
  description: "English",
  category: "Logistics",
  type: "Freelance",
  tech: [],
  live: "#",
  ar: { title: "متجر", category: "لوجستيات" },
} as unknown as Project;

describe("contentLocalizer", () => {
  it("shows what the owner wrote in Arabic", () => {
    const ar = contentLocalizer("ar");
    expect(ar.projectTitle(project)).toBe("متجر");
    expect(ar.projectCategory(project)).toBe("لوجستيات");
    expect(ar.categoryName({ name: "Logistics", nameAr: "لوجستيات" })).toBe("لوجستيات");
    expect(ar.skillGroupTitle("Mobile", "موبايل")).toBe("موبايل");
  });

  it("falls back to the built-in label, then to English", () => {
    const ar = contentLocalizer("ar");
    expect(ar.projectType(project)).toBe("عمل حر");
    expect(ar.projectDescription(project)).toBe("English");
    expect(ar.skillGroupTitle("Backend", "")).toBe("الخدمات الخلفية");
  });

  it("leaves English pages in English", () => {
    const en = contentLocalizer("en");
    expect(en.projectTitle(project)).toBe("Shop");
    expect(en.projectCategory(project)).toBe("Logistics");
  });
});
