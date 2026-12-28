import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { ContentGate } from "./ContentGate";

// The real provider needs a running router; the texts are not under test.
vi.mock("@/lib/i18n", () => ({ useI18n: () => ({ tr: (key: string) => key }) }));

const query = { queryKey: ["content", "gate-test"], queryFn: () => Promise.resolve(["item"]) };

function render(client: QueryClient) {
  const gate = createElement(ContentGate, {
    query,
    fallback: "LOADING",
    children: "CONTENT",
  });
  return renderToString(createElement(QueryClientProvider, { client }, gate));
}

describe("ContentGate", () => {
  it("shows the fallback until the first answer", () => {
    const html = render(new QueryClient());
    expect(html).toContain("LOADING");
    expect(html).not.toContain("CONTENT");
  });

  it("reports an outage instead of rendering the content as empty", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } });
    await client.prefetchQuery({
      ...query,
      retry: false,
      queryFn: () => Promise.reject(new Error("API returned 503")),
    });
    const html = render(client);
    expect(html).toContain('role="alert"');
    expect(html).toContain("error.boundary.retry");
    expect(html).not.toContain("CONTENT");
  });

  it("renders the content for a list we received, even an empty one", () => {
    const client = new QueryClient();
    client.setQueryData(query.queryKey, []);
    expect(render(client)).toContain("CONTENT");
  });
});
