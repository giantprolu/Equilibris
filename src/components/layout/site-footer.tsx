import Image from "next/image";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { Mail, MapPin, Phone } from "lucide-react";
import logo from "@/assets/logo-equilibris.png";
import { legalNav, mainNav, site } from "@/content/site";
import { Container } from "@/components/ui/container";

async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export function SiteFooter() {
  return (
    <footer className="bg-secondary-950 text-secondary-200">
      <Container className="grid gap-12 py-16 md:grid-cols-[1.2fr_1fr_1fr]">
        <div className="max-w-sm">
          <Image
            src={logo}
            alt={`Logo ${site.name}, ${site.founder}`}
            width={120}
            height={120}
            className="size-28 rounded-xl"
          />
          <p className="mt-6 text-secondary-300">
            Cabinet de coaching en entreprise et de conseil en droit social. Une
            approche qui allie psychologie du travail et droit.
          </p>
        </div>

        <nav aria-label="Pied de page">
          <h2 className="font-display text-xl text-accent-300">Navigation</h2>
          <ul className="mt-4 space-y-2">
            {mainNav.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:text-white hover:underline">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="font-display text-xl text-accent-300">Contact</h2>
          <ul className="mt-4 space-y-3">
            <li className="flex gap-3">
              <Phone aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary-300" />
              <a href={site.phone.href} className="hover:text-white hover:underline">
                {site.phone.display}
              </a>
            </li>
            <li className="flex gap-3">
              <Mail aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary-300" />
              <a href={`mailto:${site.email}`} className="break-all hover:text-white hover:underline">
                {site.email}
              </a>
            </li>
            <li className="flex gap-3">
              <MapPin aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary-300" />
              <span>
                {site.location.city}
                <br />
                {site.location.area}
              </span>
            </li>
          </ul>
        </div>
      </Container>

      <div className="border-t border-white/10">
        <Container className="flex flex-col gap-3 py-6 text-sm text-secondary-300 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <CopyrightYear /> {site.name}. Tous droits réservés.
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {legalNav.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:text-white hover:underline">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </div>
    </footer>
  );
}
