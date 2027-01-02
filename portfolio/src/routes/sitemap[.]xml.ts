import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { fetchProjectsForSitemap } from "@/lib/content";
import { languageAlternates, localizedUrl } from "@/lib/seo";

/** Tiny non-cryptographic hash (FNV-1a) used only for ETag generation. */
function hash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

interface SitemapEntry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // Mirror the live portfolio: same API list the UI renders, so
        // dashboard deletes drop out of the sitemap too. Without that list we
        // answer 503: crawlers keep the last sitemap they read and come back.
        // A 200 with only the static routes told Google that every project was
        // gone. Never fall back to bundled data, whose stale URLs would
        // resurrect deleted content for crawlers.
        const projects = await fetchProjectsForSitemap().catch(() => null);
        if (!projects) {
          return new Response("The project list is not available right now.", {
            status: 503,
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
              "Cache-Control": "no-store",
              "Retry-After": "600",
            },
          });
        }
        const entries: SitemapEntry[] = [
          { path: "/", changefreq: "weekly", priority: "1.0" },
          { path: "/about", changefreq: "monthly", priority: "0.8" },
          { path: "/skills", changefreq: "monthly", priority: "0.8" },
          { path: "/experience", changefreq: "monthly", priority: "0.8" },
          { path: "/projects", changefreq: "weekly", priority: "0.9" },
          { path: "/contact", changefreq: "yearly", priority: "0.7" },
          ...projects.map((p) => ({
            path: `/projects/${p.id}`,
            changefreq: "monthly" as const,
            priority: "0.6",
          })),
        ];

        // Each language is its own URL, and each one lists both of them.
        const pages = entries.flatMap((e) =>
          (["en", "ar"] as const).map((lang) => ({ ...e, loc: localizedUrl(e.path, lang) })),
        );
        const urls = pages.map((e) =>
          [
            `  <url>`,
            `    <loc>${e.loc}</loc>`,
            ...languageAlternates(e.path).map(
              (a) => `    <xhtml:link rel="alternate" hreflang="${a.hrefLang}" href="${a.href}"/>`,
            ),
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            `  </url>`,
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        // Weak ETag over the generated body so crawlers revalidating an hour
        // later get a 304 instead of re-downloading the whole document.
        const etag = `W/"${xml.length.toString(16)}-${hash(xml).toString(16)}"`;
        const headers = {
          "Content-Type": "application/xml",
          "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
          ETag: etag,
        };

        if (request.headers.get("if-none-match") === etag) {
          return new Response(null, { status: 304, headers });
        }

        return new Response(xml, { headers });
      },
    },
  },
});
