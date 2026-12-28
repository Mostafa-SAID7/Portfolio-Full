/** How a project's free text and links from the API are read by the pages. */

export interface ProjectText {
  /** The prose, on one line: cards, page intro and SEO description. */
  summary: string;
  /** Lines the owner started with "•", "-" or "*" in the dashboard. */
  features: string[];
}

const BULLET = /^[•\-*](?:\s+|$)/;

export function splitProjectText(text: string | null | undefined): ProjectText {
  const lines = (text ?? "").split(/\r?\n/).map((line) => line.trim());
  return {
    summary: lines.filter((line) => line && !BULLET.test(line)).join(" "),
    features: lines
      .filter((line) => BULLET.test(line))
      .map((line) => line.replace(BULLET, "").trim())
      .filter(Boolean),
  };
}

/** Host of a link without "www.", or "" when it is not an absolute URL. */
export function linkHost(url: string | null | undefined): string {
  if (!url || !URL.canParse(url)) return "";
  return new URL(url).hostname.replace(/^www\./, "");
}

const CODE_HOSTS = new Set(["github.com", "gitlab.com", "bitbucket.org"]);

/**
 * The API has one field for a project's second link. The owner uses it for the
 * code repository or for the brand's official website, so the label and icon
 * follow the address.
 */
export function projectLinkKind(url: string | null | undefined): "source" | "brand" | null {
  const host = linkHost(url);
  if (!host) return null;
  return CODE_HOSTS.has(host) ? "source" : "brand";
}
