import { expect, it, vi } from "vitest";
import { Route } from "./sitemap[.]xml";

it("is not cached while the API is down, so crawlers get the projects back", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 503 })),
  );
  const { handlers } = (
    Route.options as unknown as {
      server: { handlers: { GET: (ctx: { request: Request }) => Promise<Response> } };
    }
  ).server;
  const response = await handlers.GET({ request: new Request("https://site.test/sitemap.xml") });

  expect(response.status).toBe(200);
  expect(await response.text()).toContain("/projects</loc>");
  expect(response.headers.get("cache-control")).toBe("no-store");
});

it("lists the English and Arabic URL of every page, each linking to both", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 503 })),
  );
  const { handlers } = (
    Route.options as unknown as {
      server: { handlers: { GET: (ctx: { request: Request }) => Promise<Response> } };
    }
  ).server;
  const xml = await (
    await handlers.GET({ request: new Request("https://site.test/sitemap.xml") })
  ).text();

  expect(xml).toContain("/about</loc>");
  expect(xml).toContain("/about?lang=ar</loc>");
  expect(xml.match(/<loc>/g)).toHaveLength(12);
  expect(xml.match(/hreflang="ar"/g)).toHaveLength(12);
});
