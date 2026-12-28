import { describe, expect, it } from "vitest";
import { withCacheHeaders } from "./cache-headers";

function cacheControl(path: string, init: ResponseInit) {
  const response = withCacheHeaders(
    new Request(`https://site.test${path}`),
    new Response(null, init),
  );
  return response.headers.get("cache-control");
}

describe("project detail pages share the /projects/ prefix with the cover images", () => {
  it("always revalidates the HTML", () => {
    const html = { headers: { "content-type": "text/html; charset=utf-8" } };
    expect(cacheControl("/projects/shop", html)).toBe("public, no-cache, must-revalidate");
  });

  it("keeps the languages apart in a shared cache", () => {
    const response = withCacheHeaders(
      new Request("https://site.test/projects"),
      new Response(null, { headers: { "content-type": "text/html; charset=utf-8" } }),
    );
    expect(response.headers.get("vary")).toContain("Accept-Language");
  });

  it("does not store the redirect of a legacy link", () => {
    const redirect = { status: 307, headers: { location: "/projects/shop" } };
    expect(cacheControl("/projects/api-1", redirect)).toBeNull();
  });

  it("still caches the images", () => {
    const image = { headers: { "content-type": "image/avif" } };
    expect(cacheControl("/projects/shop.avif", image)).toContain("max-age=86400");
  });
});
