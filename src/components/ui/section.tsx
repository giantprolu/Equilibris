import { cn } from "@/lib/cn";
import { Container } from "./container";

const tones = {
  canvas: "bg-canvas",
  surface: "bg-surface",
  sage: "bg-primary-50",
  rose: "bg-accent-50",
  dark: "bg-primary-800 text-white",
} as const;

export function Section({
  id,
  tone = "canvas",
  className,
  containerClassName,
  children,
  "aria-labelledby": labelledBy,
}: {
  id?: string;
  tone?: keyof typeof tones;
  className?: string;
  containerClassName?: string;
  children: React.ReactNode;
  "aria-labelledby"?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn("py-16 sm:py-24", tones[tone], className)}
    >
      <Container className={containerClassName}>{children}</Container>
    </section>
  );
}

export function SectionHeading({
  id,
  eyebrow,
  title,
  intro,
  align = "left",
  inverted = false,
  as: Tag = "h2",
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  intro?: string;
  align?: "left" | "center";
  inverted?: boolean;
  as?: "h1" | "h2";
}) {
  return (
    <div
      className={cn(
        "max-w-2xl",
        align === "center" && "mx-auto text-center",
      )}
    >
      {eyebrow && (
        <p
          className={cn(
            "mb-3 text-sm font-bold uppercase tracking-[0.14em]",
            inverted ? "text-accent-300" : "text-accent-700",
          )}
        >
          {eyebrow}
        </p>
      )}
      <Tag
        id={id}
        className={cn(
          "text-3xl sm:text-4xl",
          inverted ? "text-white" : "text-primary-900",
        )}
      >
        {title}
      </Tag>
      {intro && (
        <p
          className={cn(
            "mt-4 text-lg",
            inverted ? "text-primary-100" : "text-ink-muted",
          )}
        >
          {intro}
        </p>
      )}
    </div>
  );
}
