"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { site } from "@/content/site";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";

type Field = "name" | "email" | "message" | "consent";
type Errors = Partial<Record<Field, string>>;

const subjects = [
  "Coaching individuel",
  "Accompagnement d'équipe",
  "Conseil en droit social",
  "Formation",
  "Autre",
];

const inputClass =
  "mt-2 block w-full rounded-xl border bg-surface px-4 py-3 text-base text-ink shadow-sm transition-colors placeholder:text-secondary-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-200";

/**
 * TEMPORAIRE : l'envoi réel (server action + email + CRM) arrive à l'étape « Vitrine + contact réel ».
 * En attendant, le formulaire valide les champs puis ouvre la messagerie du visiteur, pré-remplie.
 */
export function ContactForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [opened, setOpened] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const v = (k: string) => String(data.get(k) ?? "").trim();
    const next: Errors = {};
    if (!v("name")) next.name = "Indiquez votre nom.";
    if (!v("email")) next.email = "Indiquez votre adresse email.";
    else if (!/^\S+@\S+\.\S+$/.test(v("email")))
      next.email = "Cette adresse email ne semble pas valide.";
    if (!v("message")) next.message = "Écrivez quelques mots sur votre demande.";
    if (!data.get("consent"))
      next.consent = "Votre accord est nécessaire pour que je puisse vous répondre.";
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) {
      e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    const subject = v("subject") || "Demande de contact";
    const body = [
      v("message"),
      "",
      `${v("name")}${v("company") ? ` (${v("company")})` : ""}`,
      v("email"),
      v("phone"),
    ]
      .filter((l, i) => i < 3 || l)
      .join("\n");
    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(
      `[Site] ${subject}`,
    )}&body=${encodeURIComponent(body)}`;
    setOpened(true);
  }

  const err = (f: Field) =>
    errors[f] ? (
      <p id={`${f}-error`} className="mt-1.5 text-sm font-bold text-danger">
        {errors[f]}
      </p>
    ) : null;
  const describedBy = (f: Field) => (errors[f] ? `${f}-error` : undefined);

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2">
      <div>
        <label htmlFor="name" className="font-bold text-secondary-900">
          Nom et prénom <span className="text-accent-700">*</span>
        </label>
        <input
          id="name"
          name="name"
          autoComplete="name"
          required
          aria-invalid={!!errors.name}
          aria-describedby={describedBy("name")}
          className={cn(inputClass, errors.name ? "border-danger" : "border-line")}
        />
        {err("name")}
      </div>
      <div>
        <label htmlFor="company" className="font-bold text-secondary-900">
          Entreprise <span className="font-normal text-ink-muted">(facultatif)</span>
        </label>
        <input id="company" name="company" autoComplete="organization" className={cn(inputClass, "border-line")} />
      </div>
      <div>
        <label htmlFor="email" className="font-bold text-secondary-900">
          Email <span className="text-accent-700">*</span>
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          aria-invalid={!!errors.email}
          aria-describedby={describedBy("email")}
          className={cn(inputClass, errors.email ? "border-danger" : "border-line")}
        />
        {err("email")}
      </div>
      <div>
        <label htmlFor="phone" className="font-bold text-secondary-900">
          Téléphone <span className="font-normal text-ink-muted">(facultatif)</span>
        </label>
        <input id="phone" name="phone" type="tel" autoComplete="tel" className={cn(inputClass, "border-line")} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="subject" className="font-bold text-secondary-900">
          Sujet
        </label>
        <select id="subject" name="subject" defaultValue="" className={cn(inputClass, "border-line")}>
          <option value="">Choisissez un sujet</option>
          {subjects.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="message" className="font-bold text-secondary-900">
          Votre message <span className="text-accent-700">*</span>
        </label>
        <textarea
          id="message"
          name="message"
          rows={6}
          required
          aria-invalid={!!errors.message}
          aria-describedby={describedBy("message")}
          className={cn(inputClass, "resize-y", errors.message ? "border-danger" : "border-line")}
        />
        {err("message")}
      </div>
      <div className="sm:col-span-2">
        <label className="flex gap-3 text-[0.95rem] text-secondary-800">
          <input
            type="checkbox"
            name="consent"
            aria-invalid={!!errors.consent}
            aria-describedby={describedBy("consent")}
            className="mt-1 size-5 shrink-0 accent-primary-700"
          />
          <span>
            J&apos;accepte que mes informations soient utilisées pour répondre à ma
            demande. Elles ne sont jamais transmises à des tiers. Voir la{" "}
            <a href="/politique-confidentialite" className="font-bold text-primary-700 underline">
              politique de confidentialité
            </a>
            .
          </span>
        </label>
        {err("consent")}
      </div>
      <div className="sm:col-span-2">
        <button type="submit" className={buttonClasses("primary", "lg", "w-full sm:w-auto")}>
          Envoyer le message
          <Send aria-hidden="true" className="size-4" />
        </button>
        <p className="mt-3 text-sm text-ink-muted" aria-live="polite">
          {opened
            ? `Votre messagerie s'est ouverte avec le message prêt à partir. Si rien ne s'est passé, écrivez directement à ${site.email}.`
            : "Le bouton ouvre votre messagerie avec votre message pré-rempli."}
        </p>
      </div>
    </form>
  );
}
