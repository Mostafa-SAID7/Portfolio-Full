import { ReactNode } from "react";
import { FolderSearch, RotateCcw } from "lucide-react";

export interface EmptyStateProps {
  // `| undefined` is explicit on purpose: the project compiles with
  // `exactOptionalPropertyTypes`, so callers that pass a conditional
  // (`cond ? value : undefined`) must be allowed to do so.
  title?: string | undefined;
  message?: string | undefined;
  icon?: ReactNode | undefined;
  actionLabel?: string | undefined;
  onAction?: (() => void) | undefined;
  secondaryActionLabel?: string | undefined;
  onSecondaryAction?: (() => void) | undefined;
  className?: string | undefined;
}

export function EmptyState({
  title,
  message,
  icon,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`relative mx-auto my-12 flex max-w-xl flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-border bg-card/40 px-6 py-16 text-center sm:px-12 ${className}`}
    >
      {/* Ambient background accent */}
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-radial from-primary/5 via-transparent to-transparent"
        aria-hidden="true"
      />

      {/* Icon badge */}
      <div className="mb-5 flex size-16 items-center justify-center rounded-2xl border border-border/60 bg-foreground/5 text-primary shadow-sm">
        {icon ?? <FolderSearch className="size-8 text-primary/80" />}
      </div>

      {/* Title */}
      {title && <h3 className="type-h3 text-foreground">{title}</h3>}

      {/* Message */}
      {message && (
        <p className={`type-body max-w-md text-muted-foreground ${title ? "mt-2" : ""}`}>
          {message}
        </p>
      )}

      {/* Actions */}
      {(actionLabel || secondaryActionLabel) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <button type="button" onClick={onAction} className="btn-accent">
              <RotateCcw className="size-4" />
              <span>{actionLabel}</span>
            </button>
          )}

          {secondaryActionLabel && onSecondaryAction && (
            <button type="button" onClick={onSecondaryAction} className="btn-surface">
              <span>{secondaryActionLabel}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
