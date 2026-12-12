import Link from "next/link";
import { CalendarCheck, Mail } from "lucide-react";
import type { Block, Inline } from "@/lib/blog/markdown";
import { ButtonLink } from "@/components/ui/button";

/*
 * Rendu des articles (site public et aperçu du back-office). Uniquement des éléments React :
 * aucun HTML venu de la base n'est injecté.
 */

function Inlines({ nodes }: { nodes: Inline[] }) {
  return nodes.map((n, i) => {
    switch (n.t) {
      case "text":
        return n.v;
      case "br":
        return <br key={i} />;
      case "strong":
        return (
          <strong key={i}>
            <Inlines nodes={n.c} />
          </strong>
        );
      case "em":
        return (
          <em key={i}>
            <Inlines nodes={n.c} />
          </em>
        );
      case "link": {
        const external = /^https?:/i.test(n.href);
        if (n.href.startsWith("/"))
          return (
            <Link key={i} href={n.href}>
              <Inlines nodes={n.c} />
            </Link>
          );
        return (
          <a key={i} href={n.href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            <Inlines nodes={n.c} />
            {external && <span className="sr-only"> (nouvel onglet)</span>}
          </a>
        );
      }
    }
  });
}

export function InlineCta({ kind }: { kind: "rendez-vous" | "contact" }) {
  const rdv = kind === "rendez-vous";
  return (
    <aside className="not-prose my-10 rounded-card border border-accent-200 bg-accent-50 p-6 sm:p-7">
      <p className="font-display text-2xl text-primary-900">
        {rdv ? "Vous vous reconnaissez dans cette situation ?" : "Une question sur votre situation ?"}
      </p>
      <p className="mt-2 text-secondary-800">
        {rdv
          ? "Un premier échange permet de faire le point et de voir comment avancer, en cabinet à Englos, en visio ou par téléphone."
          : "Décrivez votre besoin en quelques lignes : je vous réponds rapidement pour convenir d'un premier échange."}
      </p>
      <ButtonLink href={rdv ? "/rendez-vous" : "/contact"} className="mt-5">
        {rdv ? <CalendarCheck aria-hidden="true" className="size-4" /> : <Mail aria-hidden="true" className="size-4" />}
        {rdv ? "Prendre rendez-vous" : "Me contacter"}
      </ButtonLink>
    </aside>
  );
}

export function Prose({ blocks }: { blocks: Block[] }) {
  return (
    <div className="prose-article">
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h2":
            return (
              <h2 key={i} id={b.id}>
                <Inlines nodes={b.c} />
              </h2>
            );
          case "h3":
            return (
              <h3 key={i} id={b.id}>
                <Inlines nodes={b.c} />
              </h3>
            );
          case "p":
            return (
              <p key={i}>
                <Inlines nodes={b.c} />
              </p>
            );
          case "quote":
            return (
              <blockquote key={i}>
                <p>
                  <Inlines nodes={b.c} />
                </p>
              </blockquote>
            );
          case "ul":
          case "ol": {
            const Tag = b.t;
            return (
              <Tag key={i}>
                {b.items.map((it, j) => (
                  <li key={j}>
                    <Inlines nodes={it} />
                  </li>
                ))}
              </Tag>
            );
          }
          case "hr":
            return <hr key={i} />;
          case "cta":
            return <InlineCta key={i} kind={b.kind} />;
        }
      })}
    </div>
  );
}
