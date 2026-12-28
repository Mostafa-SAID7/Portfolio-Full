import { PLACEHOLDER_COVER } from "@/lib/image";
import { translate, type Lang } from "@/lib/i18n";
import { SITE, absoluteUrl } from "@/lib/site";

/** Shown when a page is shared and has no picture of its own (1200x630). */
export const DEFAULT_SHARE_IMAGE = "/images/share-card.jpg";

interface PageSeoInput {
  /** Page title, already including the brand suffix when needed. */
  title: string;
  description: string;
  /** Route path, e.g. "/about". */
  path: string;
  type?: "website" | "article";
  /** `?lang=` of the request. Arabic pages have their own URL in search results. */
  lang?: Lang | undefined;
  /** Arabic title and description, used when `lang` is Arabic. */
  ar?: { title: string; description: string };
  /** Picture for shared links: a site path or an absolute URL. */
  image?: string | undefined;
  /** Optional JSON-LD payloads for this page. */
  jsonLd?: Record<string, unknown>[];
}

type HeadMeta = Record<string, string>;

/** The public URL of a page in one language: English is the bare path. */
export function localizedUrl(path: string, lang: Lang): string {
  const url = absoluteUrl(path);
  return lang === "ar" ? `${url}?lang=ar` : url;
}

/** Both languages of a page, as search engines expect them on each version. */
export function languageAlternates(path: string) {
  return [
    { hrefLang: "en", href: localizedUrl(path, "en") },
    { hrefLang: "ar", href: localizedUrl(path, "ar") },
    // The bare path answers in the visitor's own language.
    { hrefLang: "x-default", href: localizedUrl(path, "en") },
  ];
}

/**
 * Builds the full head() payload for a page: title, description, Open Graph,
 * Twitter card, canonical link, language alternates and optional JSON-LD.
 *
 * Every route uses this helper so metadata stays consistent and is defined
 * in exactly one place.
 */
export function pageSeo(input: PageSeoInput) {
  const { path, type = "website", jsonLd = [], lang = "en", ar } = input;
  const { title, description } = lang === "ar" && ar ? ar : input;
  const url = localizedUrl(path, lang);
  const picture =
    input.image && input.image !== PLACEHOLDER_COVER ? input.image : DEFAULT_SHARE_IMAGE;
  const image = /^https?:/.test(picture) ? picture : absoluteUrl(picture);

  const meta: HeadMeta[] = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: type },
    { property: "og:url", content: url },
    { property: "og:site_name", content: SITE.name },
    { property: "og:locale", content: lang === "ar" ? "ar_EG" : "en_US" },
    { property: "og:image", content: image },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
  ];

  return {
    meta,
    links: [
      { rel: "canonical", href: url },
      ...languageAlternates(path).map((link) => ({ rel: "alternate", ...link })),
    ],
    scripts: jsonLd.map((data) => ({
      type: "application/ld+json",
      children: JSON.stringify(data),
    })),
  };
}

/** `Page Title — Mostafa Samir | Senior Full Stack Engineer` */
export function pageTitle(label: string): string {
  return `${label} — ${SITE.titleSuffix}`;
}

/** The Arabic counterpart of `pageTitle`, from the dictionary the page itself uses. */
export function arabicSeo(titleKey: string, descriptionKey: string) {
  return {
    title: arabicTitle(translate("ar", titleKey)),
    description: translate("ar", descriptionKey),
  };
}

export function arabicTitle(label: string): string {
  return `${label} — ${SITE.titleSuffixAr}`;
}
