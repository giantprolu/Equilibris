import Link from "next/link";
import { cn } from "@/lib/cn";

/* Briques d'interface du back-office (composants serveur). */

export const inputClass =
  "block w-full rounded-lg border border-secondary-300 bg-white px-3 py-2 text-[0.95rem] text-ink shadow-xs " +
  "placeholder:text-secondary-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-200 " +
  "disabled:bg-secondary-50 disabled:text-ink-muted";

export const labelClass = "mb-1 block text-sm font-bold text-ink";

export const btn = {
  primary:
    "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary-700 px-4 py-2 text-sm font-bold text-white hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-60",
  secondary:
    "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-primary-700 bg-white px-4 py-2 text-sm font-bold text-primary-800 hover:bg-primary-50 disabled:opacity-60",
  ghost:
    "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-bold text-primary-800 hover:bg-primary-50",
  danger:
    "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-danger/40 bg-white px-4 py-2 text-sm font-bold text-danger hover:bg-red-50 disabled:opacity-60",
};

export function PageHeader({
  title,
  eyebrow,
  description,
  actions,
  back,
}: {
  title: string;
  eyebrow?: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-2 inline-block text-sm font-bold text-primary-700 hover:underline">
            ← {back.label}
          </Link>
        )}
        {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.14em] text-accent-700">{eyebrow}</p>}
        <h1 className="text-3xl text-ink sm:text-4xl">{title}</h1>
        {description && <div className="mt-1 text-ink-muted">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({
  title,
  actions,
  children,
  className,
  id,
}: {
  title?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn("rounded-card border border-line/80 bg-surface p-5 shadow-card sm:p-6", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-xl text-ink">{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

const tones = {
  neutral: "bg-secondary-100 text-secondary-800",
  sage: "bg-primary-100 text-primary-800",
  rose: "bg-accent-100 text-accent-800",
  danger: "bg-red-50 text-danger",
  outline: "border border-line text-ink-muted",
} as const;

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof tones; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap", tones[tone])}>{children}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-ink-muted">{children}</p>;
}

export function Field({
  label,
  name,
  hint,
  className,
  children,
}: {
  label: string;
  name: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={name} className={labelClass}>
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

export function Stat({ label, value, href, tone }: { label: string; value: React.ReactNode; href?: string; tone?: "rose" }) {
  const inner = (
    <>
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-1 font-display text-3xl text-ink tabular-nums">{value}</p>
    </>
  );
  const cls = cn(
    "block rounded-card border border-line/80 p-4 shadow-card",
    tone === "rose" ? "bg-accent-50" : "bg-surface",
    href && "hover:border-primary-400",
  );
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export function Table({ head, children }: { head: React.ReactNode[]; children: React.ReactNode }) {
  return (
    <div className="-mx-5 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-[640px] border-collapse text-left text-[0.92rem]">
        <thead>
          <tr className="border-b border-line text-xs uppercase tracking-wide text-ink-muted">
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-3 py-2 font-bold first:pl-5 sm:first:pl-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line/70">{children}</tbody>
      </table>
    </div>
  );
}

export const td = "px-3 py-2.5 align-top first:pl-5 sm:first:pl-3";
