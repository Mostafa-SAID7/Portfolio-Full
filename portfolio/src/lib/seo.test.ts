import { describe, expect, it } from "vitest";
import { PLACEHOLDER_COVER } from "@/lib/image";
import { pageSeo } from "./seo";

const page = {
  title: "About",
  description: "English text",
  path: "/about",
  ar: { title: "نبذة", description: "نص عربي" },
};
const site = "https://portfolio-market.vercel.app";
const meta = (seo: ReturnType<typeof pageSeo>, key: string) =>
  seo.meta.find((m) => m["property"] === key || m["name"] === key)?.["content"];
const link = (seo: ReturnType<typeof pageSeo>, rel: string) =>
  seo.links.filter((l) => l.rel === rel).map((l) => l.href);

describe("pageSeo", () => {
  it("gives the Arabic version its own canonical URL and text", () => {
    const seo = pageSeo({ ...page, lang: "ar" });
    expect(link(seo, "canonical")).toEqual([`${site}/about?lang=ar`]);
    expect(seo.meta).toContainEqual({ title: "نبذة" });
    expect(meta(seo, "description")).toBe("نص عربي");
    expect(meta(seo, "og:url")).toBe(`${site}/about?lang=ar`);
  });

  it("keeps the bare path for English and links both versions from each", () => {
    const both = [`${site}/about`, `${site}/about?lang=ar`, `${site}/about`];
    for (const lang of [undefined, "en", "ar"] as const) {
      expect(link(pageSeo({ ...page, lang }), "alternate")).toEqual(both);
    }
    expect(link(pageSeo(page), "canonical")).toEqual([`${site}/about`]);
  });

  it("always has an absolute picture for shared links", () => {
    const image = (value?: string) => meta(pageSeo({ ...page, image: value }), "og:image");
    expect(image()).toBe(`${site}/images/share-card.jpg`);
    expect(image(PLACEHOLDER_COVER)).toBe(`${site}/images/share-card.jpg`);
    expect(image("/api/files/a.webp")).toBe(`${site}/api/files/a.webp`);
    expect(image("https://res.cloudinary.com/x/a.webp")).toBe(
      "https://res.cloudinary.com/x/a.webp",
    );
  });
});
