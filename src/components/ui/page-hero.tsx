import { Container } from "./container";

/** En-tête des pages intérieures : fond sauge foncé, titre rose doré (contraste 5.2:1). */
export function PageHero({
  eyebrow,
  title,
  intro,
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
}) {
  return (
    <section className="relative overflow-hidden bg-primary-800 py-16 text-white sm:py-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-primary-700/60"
      />
      <Container className="relative">
        {eyebrow && (
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.14em] text-accent-200">
            {eyebrow}
          </p>
        )}
        <h1 className="max-w-3xl text-4xl text-accent-300 sm:text-5xl">{title}</h1>
        {intro && (
          <p className="mt-5 max-w-2xl text-lg text-primary-100">{intro}</p>
        )}
      </Container>
    </section>
  );
}
