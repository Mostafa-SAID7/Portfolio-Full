import { cn } from "@/lib/utils";

type TagProps = React.ComponentPropsWithoutRef<"span">;

/** Small accent pill used for categories, types and status labels. */
export function Tag({ children, className, ...rest }: TagProps) {
  return (
    <span
      {...rest}
      className={cn(
        "inline-flex items-center rounded-xl border border-primary/25 bg-primary/10 px-3 py-1 type-micro text-primary",
        className,
      )}
    >
      {children}
    </span>
  );
}
