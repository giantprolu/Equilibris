"use client";

import { Alert, PasswordInput, PendingProvider, SubmitButton, useActionForm } from "@/components/admin/forms";
import { inputClass, labelClass } from "@/components/admin/ui";
import { login } from "../_actions/auth";

export function LoginForm() {
  const { state, pending, onSubmit } = useActionForm(login);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <PendingProvider pending={pending}>
      <Alert state={state} />
      <div>
        <label htmlFor="email" className={labelClass}>
          Email
        </label>
        <input id="email" name="email" type="email" autoComplete="username" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className={labelClass}>
          Mot de passe
        </label>
        <PasswordInput id="password" name="password" autoComplete="current-password" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="code" className={labelClass}>
          Code de l&apos;application d&apos;authentification
        </label>
        <input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          maxLength={9}
          placeholder="123 456"
          className={`${inputClass} tracking-[0.3em]`}
        />
        <p className="mt-1 text-xs text-ink-muted">Téléphone indisponible ? Saisissez un de vos codes de secours (xxxx-xxxx).</p>
      </div>
      <SubmitButton className="w-full" pendingLabel="Vérification…">
        Se connecter
      </SubmitButton>
      </PendingProvider>
    </form>
  );
}
