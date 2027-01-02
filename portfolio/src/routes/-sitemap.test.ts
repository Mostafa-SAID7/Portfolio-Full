import { afterEach, beforeEach, expect, it, vi } from "vitest";

const list = [
  { id: 1, slug: "first-shop", titleEn: "First shop", descriptionEn: "A shop" },
  { id: 2, slug: "second-shop", titleEn: "Second shop", descriptionEn: "A shop" },
];

async function getSitemap(): Promise<Response> {
  const { Route } = await import("./sitemap[.]xml");
  const { handlers } = (
    Route.options as unknown as {
      server: { handlers: { GET: (ctx: { request: Request }) => Promise<Response> } };
    }
  ).server;
  return handlers.GET({ request: new Request("https://site.test/sitemap.xml") });
}

beforeEach(() => {
  // A fresh module per test: the content layer remembers the last good list.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("answers 503 while the API is down, so crawlers keep the last full list", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 503 })),
  );
  const response = await getSitemap();

  expect(response.status).toBe(503);
  expect(response.headers.get("retry-after")).toBe("600");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.text()).not.toContain("<loc>");
});

it("gives the API longer than a page does, so a cold start is not an outage", async () => {
  const timeout = vi.spyOn(AbortSignal, "timeout");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(list)),
  );
  await getSitemap();

  expect(timeout).toHaveBeenCalledWith(20_000);
});

it("lists the English and Arabic URL of every page, each linking to both", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(list)),
  );
  const response = await getSitemap();
  const xml = await response.text();

  expect(response.status).toBe(200);
  expect(xml).toContain("/about</loc>");
  expect(xml).toContain("/projects/first-shop?lang=ar</loc>");
  expect(xml.match(/<loc>/g)).toHaveLength(16);
  expect(xml.match(/hreflang="ar"/g)).toHaveLength(16);
});
