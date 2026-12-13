"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { SUBJECTS } from "@/lib/contact";
import { site } from "@/content/site";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";

type Field = "name" | "email" | "phone" | "subject" | "message" | "consent";
type Errors = Partial<Record<Field, string>>;
type Status = "idle" | "sending" | "sent" | "error";

const inputClass =
  "mt-2 block w-full rounded-xl border bg-surface px-4 py-3 text-base text-ink shadow-sm transition-colors placeholder:text-secondary-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-200";

const fieldOrder: Field[] = ["name", "email", "phone", "subject", "message", "consent"];

const TURNSTILE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/** Envoie la demande à /api/contact (enregistrement Neon + notification SMTP). */
export function ContactForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<Status>("idle");
  const [submitError, setSubmitError] = useState("");
  const [captcha, setCaptcha] = useState("");
  const captchaRef = useRef<HTMLDivElement>(null);
  const sent = status === "sent";

  // Turnstile (anti-robot), seulement si une clé est configurée. Relancé quand le formulaire réapparaît.
  useEffect(() => {
    const el = captchaRef.current;
    if (sent || !TURNSTILE_KEY || !el) return;
    const render = () => window.turnstile?.render(el, { sitekey: TURNSTILE_KEY, callback: setCaptcha, language: "fr" });
    if (window.turnstile) {
      render();
      return;
    }
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = render;
    document.head.appendChild(s);
  }, [sent]);

  function focusFirst(form: HTMLFormElement, errs: Errors) {
    const first = fieldOrder.find((f) => errs[f]);
    if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const v = (k: string) => String(data.get(k) ?? "").trim();
    const next: Errors = {};
    if (!v("name")) next.name = "Indiquez votre nom.";
    if (!v("email")) next.email = "Indiquez votre adresse email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email")))
      next.email = "Cette adresse email ne semble pas valide.";
    if (!v("message")) next.message = "Écrivez quelques mots sur votre demande.";
    if (!data.get("consent"))
      next.consent = "Votre accord est nécessaire pour traiter votre demande.";
    setErrors(next);
    setSubmitError("");
    if (Object.keys(next).length) return focusFirst(form, next);
    if (TURNSTILE_KEY && !captcha) {
      setSubmitError("Merci de valider la vérification anti-robot ci-dessus.");
      return;
    }

    setStatus("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: v("name"),
          email: v("email"),
          phone: v("phone"),
          subject: v("subject"),
          message: v("message"),
          consent: true,
          website: v("website"),
          turnstileToken: captcha,
        }),
      });
      if (res.ok) {
        form.reset();
        setCaptcha("");
        setStatus("sent");
        return;
      }
      // Un jeton Turnstile ne sert qu'une fois : on en redemande un pour le prochain essai.
      if (TURNSTILE_KEY) {
        window.turnstile?.reset();
        setCaptcha("");
      }
      const body = await res.json().catch(() => ({}));
      if (res.status === 422 && body.errors) {
        setErrors(body.errors);
        focusFirst(form, body.errors);
      } else {
        setSubmitError(body.error || "Une erreur est survenue.");
      }
      setStatus("error");
    } catch {
      setSubmitError("La connexion a échoué.");
      setStatus("error");
    }
  }

  if (status === "sent") {
    return (
      <div role="status" className="rounded-card bg-primary-50 p-8 text-center">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-full bg-primary-700 text-white">
          <CheckCircle2 aria-hidden="true" className="size-7" />
        </span>
        <h3 className="mt-4 text-2xl text-primary-900">Message envoyé</h3>
        <p className="mt-2 text-secondary-800">
          Merci pour votre message. Je vous réponds dans les plus brefs délais.
        </p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className={buttonClasses("secondary", "md", "mt-6")}
        >
          Écrire un autre message
        </button>
      </div>
    );
  }

  const err = (f: Field) =>
    errors[f] ? (
      <p id={`${f}-error`} className="mt-1.5 text-sm font-bold text-danger">
        {errors[f]}
      </p>
    ) : null;
  const describedBy = (f: Field) => (errors[f] ? `${f}-error` : undefined);

  return (
    <form noValidate onSubmit={onSubmit} className="relative grid gap-5 sm:grid-cols-2">
      {/* Pot de miel anti-spam : invisible pour les visiteurs, rempli par les robots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
        <label htmlFor="website">Ne pas remplir ce champ</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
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
        <input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          aria-invalid={!!errors.phone}
          aria-describedby={describedBy("phone")}
          className={cn(inputClass, errors.phone ? "border-danger" : "border-line")}
        />
        {err("phone")}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="subject" className="font-bold text-secondary-900">
          Sujet
        </label>
        <select
          id="subject"
          name="subject"
          defaultValue=""
          aria-invalid={!!errors.subject}
          aria-describedby={describedBy("subject")}
          className={cn(inputClass, errors.subject ? "border-danger" : "border-line")}
        >
          <option value="">Choisissez un sujet</option>
          {Object.entries(SUBJECTS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {err("subject")}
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
            J&apos;accepte que les informations saisies soient utilisées par
            Equilibris Consulting pour répondre à ma demande. Elles sont conservées 3
            ans au maximum et ne sont jamais transmises à des tiers. Vous pouvez
            demander leur consultation, rectification ou suppression à tout moment.{" "}
            <a href="/politique-confidentialite" className="font-bold text-primary-700 underline">
              Politique de confidentialité
            </a>
            <span className="text-accent-700"> *</span>
          </span>
        </label>
        {err("consent")}
      </div>
      {TURNSTILE_KEY && <div ref={captchaRef} className="sm:col-span-2" />}
      <div className="sm:col-span-2">
        {submitError && (
          <p role="alert" className="mb-4 rounded-xl border border-danger/30 bg-red-50 px-4 py-3 text-[0.95rem] text-danger">
            {submitError} Vous pouvez réessayer ou écrire directement à{" "}
            <a href={`mailto:${site.email}`} className="font-bold underline">
              {site.email}
            </a>
            .
          </p>
        )}
        <button
          type="submit"
          disabled={status === "sending"}
          className={buttonClasses("primary", "lg", "w-full sm:w-auto")}
        >
          {status === "sending" ? (
            <>
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              Envoi en cours…
            </>
          ) : (
            <>
              Envoyer le message
              <Send aria-hidden="true" className="size-4" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
