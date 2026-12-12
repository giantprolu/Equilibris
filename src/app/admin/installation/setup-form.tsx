"use client";

import Link from "next/link";
import { Alert, PasswordInput, PendingProvider, SubmitButton, useActionForm } from "@/components/admin/forms";
import { RecoveryCodes } from "@/components/admin/recovery-codes";
import { btn, inputClass, labelClass } from "@/components/admin/ui";
import { setup } from "../_actions/auth";

export function SetupForm({ token, sealed, done, children }: { token: string; sealed: string; done?: boolean; children?: React.ReactNode }) {
  const { state, pending, onSubmit } = useActionForm(setup);
  const codes = state?.data?.codes as string[] | undefined;
  if (codes) {
    return (
      <div className="space-y-5">
        <Alert state={{ ok: "Votre compte est prêt et vous êtes connectée." }} />
        <RecoveryCodes codes={codes} />
        <p className="text-sm text-ink-muted">
          Pensez à faire retirer la variable ADMIN_SETUP_TOKEN dans Vercel : elle ne sert plus.
        </p>
        <Link href="/admin" className={btn.primary}>
          J&apos;ai noté mes codes, ouvrir le back-office
        </Link>
      </div>
    );
  }
  if (done) {
    return (
      <Link href="/admin" className={btn.primary}>
        Ouvrir le back-office
      </Link>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <PendingProvider pending={pending}>
      <Alert state={state} />
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="secret" value={sealed} />
      <fieldset className="space-y-4">
        <legend className="mb-2 font-display text-xl">1. Identifiants</legend>
        <div>
          <label htmlFor="email" className={labelClass}>Email de connexion</label>
          <input id="email" name="email" type="email" autoComplete="username" required className={inputClass} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="password" className={labelClass}>Mot de passe (12 caractères min.)</label>
            <PasswordInput id="password" name="password" autoComplete="new-password" minLength={12} required className={inputClass} />
          </div>
          <div>
            <label htmlFor="confirm" className={labelClass}>Confirmation</label>
            <PasswordInput id="confirm" name="confirm" autoComplete="new-password" minLength={12} required className={inputClass} />
          </div>
        </div>
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-2 font-display text-xl">2. Double authentification</legend>
        {children}
        <div className="max-w-xs">
          <label htmlFor="code" className={labelClass}>Code affiché par l&apos;application</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={7} className={`${inputClass} tracking-[0.3em]`} />
        </div>
      </fieldset>
      <SubmitButton pendingLabel="Création…">Créer le compte</SubmitButton>
      </PendingProvider>
    </form>
  );
}
