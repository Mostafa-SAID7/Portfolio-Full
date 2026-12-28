import { beforeEach, describe, expect, it, vi } from "vitest";

const scripts: { src?: string }[] = [];
let storage: Map<string, string>;

async function load(env: { ga?: string; gtm?: string }) {
  vi.stubEnv("VITE_GA_MEASUREMENT_ID", env.ga ?? "");
  vi.stubEnv("VITE_GTM_CONTAINER_ID", env.gtm ?? "");
  vi.resetModules();
  return import("./analytics");
}

beforeEach(() => {
  scripts.length = 0;
  storage = new Map();
  vi.stubGlobal("window", { location: { origin: "https://site.test" } });
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  vi.stubGlobal("document", {
    createElement: () => ({ dataset: {} }),
    head: { appendChild: (node: { src?: string }) => scripts.push(node) },
  });
});

describe("GA4", () => {
  it("queues Arguments objects, the only shape gtag.js processes", async () => {
    const analytics = await load({ ga: "G-TEST123" });
    analytics.setAnalyticsConsent("granted");
    const { dataLayer } = window as unknown as { dataLayer: unknown[] };
    expect(dataLayer.map((entry) => Object.prototype.toString.call(entry))).toEqual([
      "[object Arguments]",
      "[object Arguments]",
    ]);
  });
});

describe("consent", () => {
  it("tells a visitor who has not answered from one who refused", async () => {
    let analytics = await load({ gtm: "GTM-TEST123" });
    expect(analytics.restoreAnalyticsConsent()).toBe("unset");

    analytics.setAnalyticsConsent("denied");
    analytics = await load({ gtm: "GTM-TEST123" });
    expect(analytics.restoreAnalyticsConsent()).toBe("denied");
  });

  it("never loads the GTM container without consent", async () => {
    const analytics = await load({ gtm: "GTM-TEST123" });
    analytics.restoreAnalyticsConsent();
    analytics.initGtm();
    expect(scripts).toHaveLength(0);

    analytics.setAnalyticsConsent("granted");
    expect(scripts).toHaveLength(1);
  });
});
