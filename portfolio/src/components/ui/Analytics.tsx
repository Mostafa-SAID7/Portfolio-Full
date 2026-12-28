"use client";

import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";
import {
  ANALYTICS_EVENTS,
  analyticsConfigured,
  analyticsConsent,
  restoreAnalyticsConsent,
  setAnalyticsConsent,
  trackEvent,
  trackPageView,
  type AnalyticsConsent,
} from "@/lib/analytics";

/**
 * Analytics bridge: loads GA4 after consent and reports one page view per
 * route change.
 *
 * The router hook is the single source of truth for "the visitor is looking at
 * X now" – the automatic Enhanced‑Measurement page view is switched off in
 * `initAnalytics`, so a client‑side navigation produces exactly one event.
 */
export function Analytics() {
  // null until the stored choice has been read (never during SSR/hydration).
  const [consent, setConsent] = useState<AnalyticsConsent | null>(null);
  const location = useRouterState({ select: (state) => state.location });

  // Restore the stored choice and (re)start analytics when it was granted.
  useEffect(() => {
    const stored = restoreAnalyticsConsent();
    // localStorage only exists after hydration, so this one render is needed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConsent(stored);
  }, []);

  // One page view per route change – path only, never the query string.
  useEffect(() => {
    if (analyticsConsent() !== "granted") return;
    const path = location.pathname;
    const title = typeof document !== "undefined" ? document.title : undefined;
    trackPageView(path, title);
  }, [location.pathname]);

  if (!analyticsConfigured() || consent !== "unset") return null;

  return (
    <ConsentPrompt
      onGrant={() => {
        setAnalyticsConsent("granted");
        setConsent("granted");
        // The page-view effect is keyed on the pathname, so it does not fire
        // on a plain consent change — send the first view explicitly.
        trackPageView(location.pathname, document.title);
        trackEvent(ANALYTICS_EVENTS.ctaClick, { cta: "analytics_consent_granted" });
      }}
      onDeny={() => {
        setAnalyticsConsent("denied");
        setConsent("denied");
      }}
    />
  );
}

/**
 * A single, quiet consent pill, shown until the visitor answers. It is the only
 * place where analytics can be turned on: neither GA4 nor GTM is ever loaded
 * before "allow", and a refusal is remembered.
 */
function ConsentPrompt({ onGrant, onDeny }: { onGrant: () => void; onDeny: () => void }) {
  const { tr } = useI18n();

  return (
    <div
      role="dialog"
      aria-label={tr("consent.label")}
      className="fixed bottom-4 start-4 z-[150] flex max-w-[22rem] flex-col gap-3 rounded-2xl border border-border bg-card/95 p-4 text-start shadow-glow backdrop-blur-md"
    >
      <p className="type-body text-card-foreground/85">{tr("consent.question")}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-accent type-label" onClick={onGrant}>
          {tr("consent.allow")}
        </button>
        <button type="button" className="btn-surface type-label" onClick={onDeny}>
          {tr("consent.deny")}
        </button>
      </div>
    </div>
  );
}
