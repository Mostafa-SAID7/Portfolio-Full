import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { CloudOff } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { useI18n } from "@/lib/i18n";

interface ContentGateProps {
  /** One of the `portfolio*Query` options; shares its cache with the section's own hook. */
  query: { queryKey: readonly unknown[]; queryFn: () => Promise<unknown[]>; staleTime?: number };
  /** Shown until the API answers for the first time. */
  fallback?: ReactNode;
  children?: ReactNode;
}

/**
 * Renders a section only once its content has arrived. While the API is down it
 * says so and offers a retry, so an outage never reads as an empty portfolio.
 */
export function ContentGate({ query, fallback = null, children }: ContentGateProps) {
  const { tr } = useI18n();
  const { data, isError, refetch } = useQuery(query);

  if (data) return children;
  if (!isError) return fallback;

  return (
    <div role="alert">
      <EmptyState
        icon={<CloudOff className="size-8 text-primary/80" aria-hidden />}
        title={tr("content.unavailable.title")}
        message={tr("content.unavailable.desc")}
        actionLabel={tr("error.boundary.retry")}
        onAction={() => void refetch()}
      />
    </div>
  );
}
