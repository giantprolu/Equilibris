"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { bookingConfig } from "@/content/booking";
import { site } from "@/content/site";
import { buttonClasses } from "@/components/ui/button";

type Info = { label: string; start: string; status: "confirmed" | "cancelled"; canCancel: boolean };

const full = new Intl.DateTimeFormat("fr-FR", {
  timeZone: bookingConfig.timeZone,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function CancelPanel() {
  const token = useSearchParams().get("t") ?? "";
  const [info, setInfo] = useState<Info | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "not_found" | "error" | "sending" | "cancelled">(
    token ? "loading" : "not_found",
  );

  useEffect(() => {
    if (!token) return;
    fetch(`/api/booking/cancel?t=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 404) return setState("not_found");
        if (!r.ok) throw new Error();
        setInfo(await r.json());
        setState("ready");
      })
      .catch(() => setState("error"));
  }, [token]);

  async function cancel() {
    setState("sending");
    try {
      const r = await fetch("/api/booking/cancel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const body = await r.json().catch(() => ({}));
      if (body.result === "cancelled" || body.result === "already") return setState("cancelled");
      if (body.result === "too_late" && info) return setInfo({ ...info, canCancel: false }), setState("ready");
      setState("error");
    } catch {
      setState("error");
    }
  }

  const phone = (
    <a href={site.phone.href} className="font-bold text-primary-700 underline">
      {site.phone.display}
    </a>
  );

  if (state === "loading") return <p className="flex items-center gap-2 text-ink-muted"><Loader2 aria-hidden="true" className="size-4 animate-spin" /> Chargement…</p>;
  if (state === "not_found") return <p className="text-secondary-800">Ce lien n&apos;est pas valide. Pour toute question sur votre rendez-vous, appelez le {phone}.</p>;
  if (state === "error") return <p role="alert" className="text-secondary-800">Une erreur est survenue. Réessayez dans un instant ou appelez le {phone}.</p>;
  if (state === "cancelled" || info?.status === "cancelled") {
    return (
      <div role="status">
        <h2 className="text-2xl text-primary-900">Rendez-vous annulé</h2>
        <p className="mt-3 text-secondary-800">Votre rendez-vous est bien annulé. Vous recevez une confirmation par email.</p>
        <a href="/rendez-vous" className={buttonClasses("primary", "md", "mt-6")}>Reprendre rendez-vous</a>
      </div>
    );
  }
  if (!info) return null;
  return (
    <div>
      <h2 className="text-2xl text-primary-900">{info.label}</h2>
      <p className="mt-2 text-lg text-secondary-800">Le {full.format(new Date(info.start))}</p>
      {info.canCancel ? (
        <>
          <p className="mt-6 text-secondary-800">Souhaitez-vous annuler ce rendez-vous ?</p>
          <button type="button" onClick={cancel} disabled={state === "sending"} className={buttonClasses("primary", "md", "mt-4")}>
            {state === "sending" ? <><Loader2 aria-hidden="true" className="size-4 animate-spin" /> Annulation…</> : "Annuler le rendez-vous"}
          </button>
        </>
      ) : (
        <p className="mt-6 text-secondary-800">
          L&apos;annulation en ligne n&apos;est plus possible à moins de {bookingConfig.cancelCutoffHours} h du rendez-vous.
          Merci de prévenir directement au {phone}.
        </p>
      )}
    </div>
  );
}
