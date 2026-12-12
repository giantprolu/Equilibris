import Link from "next/link";
import { cn } from "@/lib/cn";

const variants = {
  primary:
    "bg-primary-700 text-white shadow-sm hover:bg-primary-800 active:bg-primary-900",
  secondary:
    "border border-primary-700 text-primary-800 hover:bg-primary-50 active:bg-primary-100",
  rose: "bg-accent-300 text-secondary-950 hover:bg-accent-200 active:bg-accent-400",
  ghostLight:
    "border border-white/40 text-white hover:bg-white/10 active:bg-white/20",
} as const;

const sizes = {
  md: "min-h-11 px-5 py-2.5 text-[0.95rem]",
  lg: "min-h-12 px-6 py-3 text-base",
} as const;

export type ButtonVariant = keyof typeof variants;

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: keyof typeof sizes = "md",
  className?: string,
) {
  return cn(
    "inline-flex cursor-pointer items-center justify-center gap-2 rounded-full font-bold",
    "transition-colors duration-200 ease-out-soft disabled:cursor-not-allowed disabled:opacity-60",
    variants[variant],
    sizes[size],
    className,
  );
}

export function ButtonLink({
  href,
  variant,
  size,
  className,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: keyof typeof sizes;
  className?: string;
  children: React.ReactNode;
}) {
  const external = /^(https?:|mailto:|tel:)/.test(href);
  const classes = buttonClasses(variant, size, className);
  if (external) {
    return (
      <a href={href} className={classes}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  );
}
