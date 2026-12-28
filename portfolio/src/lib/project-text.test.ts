import { describe, expect, it } from "vitest";
import { linkHost, projectLinkKind, splitProjectText } from "./project-text";

describe("splitProjectText", () => {
  it("reads the lines that start with a bullet as features", () => {
    expect(splitProjectText("Online store.\n\n• Search\n- Wishlist\n* Arabic")).toEqual({
      summary: "Online store.",
      features: ["Search", "Wishlist", "Arabic"],
    });
  });

  it("keeps a plain description whole", () => {
    expect(splitProjectText("Ready-to-eat food - for cafés.\nSecond line.")).toEqual({
      summary: "Ready-to-eat food - for cafés. Second line.",
      features: [],
    });
  });

  it("ignores empty bullets and missing text", () => {
    expect(splitProjectText("Store\n•\n-  ")).toEqual({ summary: "Store", features: [] });
    expect(splitProjectText(null)).toEqual({ summary: "", features: [] });
  });
});

describe("projectLinkKind", () => {
  it.each([
    ["https://github.com/me/shop", "source"],
    ["https://www.gitlab.com/me/shop", "source"],
    ["https://haxel.me/", "brand"],
    ["https://github.com.example.org/", "brand"],
    ["not a url", null],
    ["", null],
    [undefined, null],
  ])("%s → %s", (url, kind) => {
    expect(projectLinkKind(url)).toBe(kind);
  });
});

describe("linkHost", () => {
  it("shows the bare host", () => {
    expect(linkHost("https://www.dawarkitchen.com/menu")).toBe("dawarkitchen.com");
    expect(linkHost("#")).toBe("");
  });
});
