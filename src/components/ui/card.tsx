import { cn } from "@/lib/cn";

export function Card({
  className,
  children,
  as: Tag = "div",
}: {
  className?: string;
  children: React.ReactNode;
  as?: "div" | "article" | "li";
}) {
  return (
    <Tag
      className={cn(
        "rounded-card border border-line/70 bg-surface p-6 shadow-card sm:p-8",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function IconBadge({
  children,
  tone = "sage",
}: {
  children: React.ReactNode;
  tone?: "sage" | "rose";
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-12 shrink-0 items-center justify-center rounded-full",
        tone === "sage"
          ? "bg-primary-100 text-primary-700"
          : "bg-accent-100 text-accent-700",
      )}
    >
      {children}
    </span>
  );
}
