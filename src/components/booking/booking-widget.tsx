"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarCheck2, ChevronLeft, ChevronRight, Clock, Loader2, MapPin, Phone, Video } from "lucide-react";
import { bookingConfig, MODE_LABELS, type AppointmentType, type BookingMode } from "@/content/booking";
import { site } from "@/content/site";
import { addDays, openingFor, type DaySlots } from "@/lib/booking/slots";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const TZ = bookingConfig.timeZone;

const fmt = {
  day: new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }),
  dayLong: new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }),
  time: new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }),
  full: new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }),
};

function parisToday(): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return p; // en-CA → AAAA-MM-JJ
}

function mondayOf(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDays(date, -((dow + 6) % 7));
}

/** Midi UTC du jour : évite tout décalage d'affichage de la date. */
const noon = (date: string) => new Date(`${date}T12:00:00Z`);

const MODE_ICONS: Record<BookingMode, typeof Video> = { cabinet: MapPin, visio: Video, telephone: Phone };

type Step = "type" | "slot" | "form" | "done";
type Hold = { holdId: string; expiresAt: string; start: string };
type Done = { start: string; mode: BookingMode; videoUrl: string | null };
type Errors = Partial<Record<"mode" | "start" | "name" | "email" | "phone" | "message" | "consent", string>>;

const inputClass =
  "mt-2 block w-full rounded-xl border bg-surface px-4 py-3 text-base text-ink shadow-sm transition-colors placeholder:text-secondary-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-200";

declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, o: { sitekey: string; callback: (t: string) => void; language?: string }) => string; reset: (id?: string) => void };
  }
}
const TURNSTILE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export function BookingWidget({ types }: { types: AppointmentType[] }) {
  const [step, setStep] = useState<Step>("type");
  const [type, setType] = useState<AppointmentType | null>(null);
  const [mode, setMode] = useState<BookingMode | null>(null);
  const [week, setWeek] = useState("");
  const [days, setDays] = useState<DaySlots[] | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [stale, setStale] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [hold, setHold] = useState<Hold | null>(null);
  const [notice, setNotice] = useState("");
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [captcha, setCaptcha] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const captchaRef = useRef<HTMLDivElement>(null);

  // Bornes calculées au clic (jamais au rendu serveur : la date du jour change).
  const [bounds, setBounds] = useState({ first: "", last: "" });
  const firstWeek = bounds.first;
  const lastWeek = bounds.last;

  /** Charge une semaine ; si elle est vide, avance jusqu'à `autoAdvance` semaines. */
  const loadWeek = useCallback(async (t: AppointmentType, start: string, autoAdvance = 0) => {
    setLoading(true);
    setNotice("");
    try {
      const last = mondayOf(addDays(parisToday(), bookingConfig.horizonDays));
      let monday = start;
      for (let i = 0; ; i++) {
        const res = await fetch(`/api/booking/slots?type=${t.key}&from=${monday}&to=${addDays(monday, 6)}`, { cache: "no-store" });
        if (res.status === 503) {
          setUnavailable(true);
          return;
        }
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { days: DaySlots[]; stale: boolean };
        const withSlots = data.days.filter((d) => d.slots.length);
        if (!withSlots.length && i < autoAdvance && monday < last) {
          monday = addDays(monday, 7);
          continue;
        }
        setWeek(monday);
        setDays(data.days);
        setStale(data.stale);
        setSelectedDay(withSlots[0]?.date ?? null);
        return;
      }
    } catch {
      setNotice("Les disponibilités n'ont pas pu être chargées. Réessayez dans un instant.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  // Turnstile (anti-robot), seulement si une clé est configurée.
  useEffect(() => {
    if (step !== "form" || !TURNSTILE_KEY || !captchaRef.current) return;
    const el = captchaRef.current;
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
  }, [step]);

  function chooseType(t: AppointmentType) {
    setType(t);
    setMode(t.modes.length === 1 ? t.modes[0] : null);
    setDays(null);
    setStep("slot");
    const today = parisToday();
    const first = mondayOf(addDays(today, 1));
    setBounds({ first, last: mondayOf(addDays(today, bookingConfig.horizonDays)) });
    void loadWeek(t, first, 4);
  }

  async function chooseSlot(start: string) {
    if (!type) return;
    if (!mode) {
      setErrors({ mode: "Choisissez d'abord comment se déroule le rendez-vous." });
      document.getElementById("mode-group")?.focus();
      return;
    }
    setLoading(true);
    setNotice("");
    try {
      const res = await fetch("/api/booking/hold", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: type.key, start }),
      });
      if (res.status === 409) {
        setNotice("Ce créneau vient d'être pris. Voici les disponibilités à jour.");
        await loadWeek(type, week);
        return;
      }
      if (res.status === 503) return setUnavailable(true);
      if (!res.ok) throw new Error();
      const h = (await res.json()) as { holdId: string; expiresAt: string };
      setHold({ ...h, start });
      setAlternatives([]);
      setErrors({});
      setStep("form");
    } catch {
      setNotice("Le créneau n'a pas pu être réservé. Réessayez dans un instant.");
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!type || !hold || !mode) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const v = (k: string) => String(data.get(k) ?? "").trim();
    const next: Errors = {};
    if (!v("name")) next.name = "Indiquez votre nom.";
    if (!v("email")) next.email = "Indiquez votre adresse email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email"))) next.email = "Cette adresse email ne semble pas valide.";
    if (mode === "telephone" && !v("phone")) next.phone = "Indiquez le numéro auquel vous joindre.";
    if (!data.get("consent")) next.consent = "Votre accord est nécessaire pour enregistrer le rendez-vous.";
    setErrors(next);
    setNotice("");
    if (Object.keys(next).length) {
      form.querySelector<HTMLElement>(`[name="${Object.keys(next)[0]}"]`)?.focus();
      return;
    }
    if (TURNSTILE_KEY && !captcha) {
      setNotice("Merci de valider la vérification anti-robot.");
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: type.key,
          mode,
          start: hold.start,
          holdId: hold.holdId,
          name: v("name"),
          email: v("email"),
          phone: v("phone"),
          message: v("message"),
          consent: true,
          website: v("website"),
          turnstileToken: captcha,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && body.ok) {
        setDone({ start: body.start, mode: body.mode, videoUrl: body.videoUrl });
        setStep("done");
        return;
      }
      if (res.status === 409 && body.reason === "taken") {
        setAlternatives(body.alternatives ?? []);
        setNotice("Ce créneau vient d'être pris par quelqu'un d'autre. Choisissez un créneau proche ci-dessous ou revenez au calendrier.");
      } else if (res.status === 422 && body.errors) {
        setErrors(body.errors);
      } else if (body.reason === "once_per_email") {
        setNotice("Un premier échange découverte a déjà été réservé avec cette adresse email. Choisissez une séance individuelle ou contactez-moi directement.");
      } else if (res.status === 429) {
        setNotice("Trop de tentatives en peu de temps. Réessayez dans une heure ou appelez-moi directement.");
      } else if (res.status === 403) {
        setNotice("La vérification anti-robot a échoué. Rechargez la page et réessayez.");
      } else if (res.status === 503) {
        setUnavailable(true);
      } else {
        setNotice("Une erreur est survenue, le rendez-vous n'est pas enregistré.");
      }
      if (TURNSTILE_KEY) {
        window.turnstile?.reset();
        setCaptcha("");
      }
    } catch {
      setNotice("La connexion a échoué, le rendez-vous n'est pas enregistré.");
    } finally {
      setSending(false);
    }
  }

  if (unavailable) return <Fallback />;

  const err = (f: keyof Errors) =>
    errors[f] ? (
      <p id={`${f}-error`} className="mt-1.5 text-sm font-bold text-danger">
        {errors[f]}
      </p>
    ) : null;

  /* ---------- Étape 4 : confirmé ---------- */
  if (step === "done" && done && type) {
    return (
      <div role="status" className="rounded-card bg-primary-50 p-8 text-center sm:p-10">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-full bg-primary-700 text-white">
          <CalendarCheck2 aria-hidden="true" className="size-7" />
        </span>
        <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-28 mt-4 text-3xl text-primary-900">
          Rendez-vous confirmé
        </h2>
        <p className="mt-3 text-lg text-secondary-800">
          {type.label}, le <strong>{fmt.full.format(new Date(done.start))}</strong>
        </p>
        <p className="mt-2 text-secondary-800">{MODE_LABELS[done.mode]}</p>
        {done.videoUrl && (
          <p className="mt-2 break-all text-secondary-800">
            Lien de la visio :{" "}
            <a href={done.videoUrl} className="font-bold text-primary-700 underline" target="_blank" rel="noreferrer">
              {done.videoUrl}
            </a>
          </p>
        )}
        <p className="mx-auto mt-6 max-w-lg text-ink-muted">
          Un email de confirmation vous est envoyé avec le détail et un lien pour annuler si besoin.
          Pensez à vérifier vos courriers indésirables.
        </p>
      </div>
    );
  }

  /* ---------- Étape 1 : type ---------- */
  if (step === "type" || !type) {
    return (
      <div>
        <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-28 text-3xl text-primary-900">
          Quel rendez-vous souhaitez-vous ?
        </h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {types.map((t) => (
            <li key={t.key}>
              <button
                type="button"
                onClick={() => chooseType(t)}
                className="group flex h-full w-full cursor-pointer flex-col rounded-card border border-line/70 bg-surface p-6 text-left shadow-card transition-colors duration-200 hover:border-primary-400 hover:bg-primary-50"
              >
                <span className="font-display text-2xl text-primary-900">{t.label}</span>
                <span className="mt-2 flex items-center gap-2 text-sm font-bold text-secondary-700">
                  <Clock aria-hidden="true" className="size-4" /> {t.durationMin} min · {t.priceNote}
                </span>
                <span className="mt-3 text-secondary-800">{t.description}</span>
                <span className="mt-4 text-sm text-ink-muted">{t.modes.map((m) => MODE_LABELS[m]).join(" · ")}</span>
                <span className="mt-auto pt-5 font-bold text-primary-700 group-hover:underline">Choisir un créneau →</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const back = (to: Step) => (
    <button type="button" onClick={() => setStep(to)} className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-bold text-primary-700 hover:underline">
      <ArrowLeft aria-hidden="true" className="size-4" /> Retour
    </button>
  );

  /* ---------- Étape 3 : coordonnées ---------- */
  if (step === "form" && hold && mode) {
    return (
      <div>
        {back("slot")}
        <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-28 mt-2 text-3xl text-primary-900">
          Vos coordonnées
        </h2>
        <div className="mt-4 rounded-xl border border-primary-200 bg-primary-50 px-5 py-4 text-secondary-800">
          <p className="font-bold text-primary-900">
            {type.label} · {fmt.full.format(new Date(hold.start))}
          </p>
          <p className="text-sm">
            {MODE_LABELS[mode]} · {type.durationMin} min. Ce créneau vous est réservé pendant {bookingConfig.holdMinutes} minutes.
          </p>
        </div>

        {notice && (
          <div role="alert" className="mt-4 rounded-xl border border-accent-300 bg-accent-50 px-4 py-3 text-secondary-900">
            <p>{notice}</p>
            {alternatives.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {alternatives.map((a) => (
                  <li key={a}>
                    <button type="button" onClick={() => chooseSlot(a)} className={buttonClasses("secondary", "md")}>
                      {fmt.day.format(new Date(a))} à {fmt.time.format(new Date(a))}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <form noValidate onSubmit={onSubmit} className="relative mt-6 grid gap-5 sm:grid-cols-2">
          <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
            <label htmlFor="bk-website">Ne pas remplir ce champ</label>
            <input id="bk-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="bk-name" className="font-bold text-secondary-900">
              Nom et prénom <span className="text-accent-700">*</span>
            </label>
            <input id="bk-name" name="name" autoComplete="name" required aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-error" : undefined} className={cn(inputClass, errors.name ? "border-danger" : "border-line")} />
            {err("name")}
          </div>
          <div>
            <label htmlFor="bk-email" className="font-bold text-secondary-900">
              Email <span className="text-accent-700">*</span>
            </label>
            <input id="bk-email" name="email" type="email" inputMode="email" autoComplete="email" required aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} className={cn(inputClass, errors.email ? "border-danger" : "border-line")} />
            {err("email")}
          </div>
          <div>
            <label htmlFor="bk-phone" className="font-bold text-secondary-900">
              Téléphone{" "}
              {mode === "telephone" ? <span className="text-accent-700">*</span> : <span className="font-normal text-ink-muted">(facultatif)</span>}
            </label>
            <input id="bk-phone" name="phone" type="tel" autoComplete="tel" aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "phone-error" : undefined} className={cn(inputClass, errors.phone ? "border-danger" : "border-line")} />
            {err("phone")}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="bk-message" className="font-bold text-secondary-900">
              En quelques mots, votre besoin <span className="font-normal text-ink-muted">(facultatif)</span>
            </label>
            <textarea id="bk-message" name="message" rows={4} maxLength={2000} aria-invalid={!!errors.message} className={cn(inputClass, "resize-y", errors.message ? "border-danger" : "border-line")} />
            {err("message")}
          </div>
          <div className="sm:col-span-2">
            <label className="flex gap-3 text-[0.95rem] text-secondary-800">
              <input type="checkbox" name="consent" aria-invalid={!!errors.consent} aria-describedby={errors.consent ? "consent-error" : undefined} className="mt-1 size-5 shrink-0 accent-primary-700" />
              <span>
                J&apos;accepte que ces informations soient utilisées par Equilibris Consulting pour organiser ce
                rendez-vous et vous recontacter. Elles sont conservées 3 ans au maximum et ne sont jamais
                transmises à des tiers à des fins commerciales.{" "}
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
            <button type="submit" disabled={sending} className={buttonClasses("primary", "lg", "w-full sm:w-auto")}>
              {sending ? (
                <>
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Réservation en cours…
                </>
              ) : (
                <>
                  Confirmer le rendez-vous <CalendarCheck2 aria-hidden="true" className="size-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    );
  }

  /* ---------- Étape 2 : mode + créneau ---------- */
  const current = days?.find((d) => d.date === selectedDay);
  return (
    <div>
      {back("type")}
      <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-28 mt-2 text-3xl text-primary-900">
        {type.label}
      </h2>
      <p className="mt-1 text-ink-muted">
        {type.durationMin} min · {type.priceNote}
      </p>

      {type.modes.length > 1 && (
        <fieldset id="mode-group" tabIndex={-1} className="mt-6">
          <legend className="font-bold text-secondary-900">Comment souhaitez-vous échanger ?</legend>
          <div className="mt-3 flex flex-wrap gap-3">
            {type.modes.map((m) => {
              const Icon = MODE_ICONS[m];
              return (
                <label
                  key={m}
                  className={cn(
                    "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-5 py-2.5 font-bold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-accent-500",
                    mode === m ? "border-primary-700 bg-primary-700 text-white" : "border-line bg-surface text-secondary-800 hover:border-primary-400",
                  )}
                >
                  <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => { setMode(m); setErrors({}); }} className="sr-only" />
                  <Icon aria-hidden="true" className="size-4" /> {MODE_LABELS[m]}
                </label>
              );
            })}
          </div>
          {err("mode")}
        </fieldset>
      )}

      <div className="mt-8 flex items-center justify-between gap-4">
        <button type="button" aria-label="Semaine précédente" disabled={loading || week <= firstWeek} onClick={() => loadWeek(type, addDays(week, -7))} className={buttonClasses("secondary", "md", "px-3")}>
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        <p className="text-center font-bold text-secondary-900" aria-live="polite">
          {week && `Semaine du ${fmt.dayLong.format(noon(week))}`}
        </p>
        <button type="button" aria-label="Semaine suivante" disabled={loading || week >= lastWeek} onClick={() => loadWeek(type, addDays(week, 7))} className={buttonClasses("secondary", "md", "px-3")}>
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>

      {notice && (
        <p role="alert" className="mt-4 rounded-xl border border-accent-300 bg-accent-50 px-4 py-3 text-secondary-900">
          {notice}
        </p>
      )}
      {stale && (
        <p className="mt-4 text-sm text-ink-muted">Disponibilités en cours de mise à jour : le créneau sera revérifié à la confirmation.</p>
      )}

      <div aria-busy={loading} className={cn("mt-6 transition-opacity", loading && "opacity-50")}>
        {!days ? (
          <p className="flex items-center gap-2 text-ink-muted">
            <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Chargement des disponibilités…
          </p>
        ) : (
          <>
            <div role="group" aria-label="Jours" className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
              {days.filter((d) => openingFor(bookingConfig, d.date).length > 0).map((d) => {
                const n = d.slots.length;
                const active = d.date === selectedDay;
                return (
                  <button
                    key={d.date}
                    type="button"
                    disabled={!n}
                    aria-pressed={active}
                    onClick={() => setSelectedDay(d.date)}
                    className={cn(
                      "flex min-h-16 cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-2 text-sm transition-colors disabled:cursor-not-allowed disabled:border-transparent disabled:bg-secondary-50 disabled:text-secondary-400",
                      active ? "border-primary-700 bg-primary-700 text-white" : "border-line bg-surface text-secondary-900 hover:border-primary-400",
                    )}
                  >
                    <span className="font-bold first-letter:uppercase">{fmt.day.format(noon(d.date))}</span>
                    <span className={cn("text-xs", active ? "text-primary-100" : "text-ink-muted")}>{n ? `${n} créneau${n > 1 ? "x" : ""}` : "complet"}</span>
                  </button>
                );
              })}
            </div>

            {current && current.slots.length > 0 ? (
              <div className="mt-6">
                <h3 className="font-sans text-base font-bold text-secondary-900 first-letter:uppercase">{fmt.dayLong.format(noon(current.date))}</h3>
                <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                  {current.slots.map((s) => (
                    <li key={s.start}>
                      <button type="button" disabled={loading} onClick={() => chooseSlot(s.start)} className="min-h-11 w-full cursor-pointer rounded-xl border border-primary-300 bg-surface font-bold text-primary-800 tabular-nums transition-colors hover:bg-primary-50 active:bg-primary-100 disabled:opacity-60">
                        {fmt.time.format(new Date(s.start))}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-6 text-ink-muted">
                Aucun créneau libre cette semaine. Essayez la semaine suivante ou appelez le{" "}
                <a href={site.phone.href} className="font-bold text-primary-700 underline">{site.phone.display}</a>.
              </p>
            )}
          </>
        )}
      </div>
      <p className="mt-6 text-sm text-ink-muted">Horaires affichés à l&apos;heure de Paris.</p>
    </div>
  );
}

function Fallback() {
  return (
    <div role="status" className="rounded-card border border-accent-200 bg-accent-50 p-8">
      <h2 className="text-2xl text-primary-900">La réservation en ligne est momentanément indisponible</h2>
      <p className="mt-3 text-secondary-800">
        Vous pouvez prendre rendez-vous par téléphone ou m&apos;écrire : je vous propose un créneau rapidement.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={site.phone.href} className={buttonClasses("primary", "md")}>
          Appeler le {site.phone.display}
        </a>
        <a href="/contact" className={buttonClasses("secondary", "md")}>
          Écrire un message
        </a>
      </div>
    </div>
  );
}
