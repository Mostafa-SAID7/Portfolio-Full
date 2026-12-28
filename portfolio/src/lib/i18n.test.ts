import { describe, expect, it } from "vitest";
import { langFromAcceptLanguage } from "@/lib/i18n";

describe("langFromAcceptLanguage", () => {
  // Has to pick what navigator.language gives the browser: the first entry.
  it.each([
    ["ar-EG,ar;q=0.9,en;q=0.8", "ar"],
    ["AR", "ar"],
    ["en-US,en;q=0.9,ar;q=0.8", "en"],
    ["fr-FR,ar;q=0.9", "en"],
    ["arn", "en"],
  ])("%s → %s", (header, lang) => {
    expect(langFromAcceptLanguage(header)).toBe(lang);
  });

  it("knows nothing without the header", () => {
    expect(langFromAcceptLanguage(undefined)).toBeNull();
    expect(langFromAcceptLanguage("")).toBeNull();
  });
});
