"use client";

import { createContext, startTransition, useActionState, useContext, useState } from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/cn";
import { btn } from "./ui";

export type ActionState = { error?: string; ok?: string; data?: Record<string, unknown> } | null;
export type FormAction = (prev: ActionState, fd: FormData) => Promise<ActionState>;

const PendingContext = createContext(false);

/**
 * Soumission sans la remise à zéro automatique des formulaires de React 19 : en cas d'erreur,
 * la saisie reste en place.
 */
export function useActionForm(action: FormAction, guard?: (submitter: HTMLElement | null) => boolean) {
  const [state, formAction, pending] = useActionState(action, null);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    if (guard && !guard(submitter)) return;
    const fd = new FormData(e.currentTarget, submitter);
    startTransition(() => formAction(fd));
  };
  return { state, pending, onSubmit };
}

export function PendingProvider({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return <PendingContext value={pending}>{children}</PendingContext>;
}

export function SubmitButton({
  children,
  variant = "primary",
  className,
  pendingLabel,
  name,
  value,
}: {
  children: React.ReactNode;
  variant?: keyof typeof btn;
  className?: string;
  pendingLabel?: string;
  name?: string;
  value?: string;
}) {
  const status = useFormStatus();
  const pending = useContext(PendingContext) || status.pending;
  return (
    <button type="submit" disabled={pending} name={name} value={value} className={cn(btn[variant], className)}>
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}

export function Alert({ state }: { state: ActionState }) {
  if (!state?.error && !state?.ok) return null;
  return (
    <p
      role={state.error ? "alert" : "status"}
      className={cn(
        "rounded-lg px-4 py-3 text-sm",
        state.error ? "border border-danger/30 bg-red-50 text-danger" : "border border-primary-200 bg-primary-50 text-primary-800",
      )}
    >
      {state.error ?? state.ok}
    </p>
  );
}

/** Formulaire branché sur une action serveur, avec message d'erreur ou de succès. */
export function ActionForm({
  action,
  children,
  className,
  confirm,
}: {
  action: FormAction;
  children: React.ReactNode;
  className?: string;
  confirm?: string;
}) {
  const { state, pending, onSubmit } = useActionForm(action, () => !confirm || window.confirm(confirm));
  return (
    <form onSubmit={onSubmit} className={cn("space-y-4", className)}>
      <PendingProvider pending={pending}>
        <Alert state={state} />
        {children}
      </PendingProvider>
    </form>
  );
}

/** Petit formulaire d'un bouton (changer un statut, supprimer…) avec confirmation optionnelle. */
export function ButtonForm({
  action,
  fields,
  label,
  variant = "secondary",
  confirm,
  className,
}: {
  action: FormAction;
  fields?: Record<string, string>;
  label: React.ReactNode;
  variant?: keyof typeof btn;
  confirm?: string;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form
      action={formAction}
      className={cn("inline-flex flex-col gap-1", className)}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {fields && Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <SubmitButton variant={variant}>{label}</SubmitButton>
      {state?.error && (
        <span role="alert" className="max-w-xs text-xs text-danger">
          {state.error}
        </span>
      )}
    </form>
  );
}

export function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? "text" : "password"} className={cn(props.className, "pr-24")} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-1 my-1 rounded-md px-3 text-xs font-bold text-primary-800 hover:bg-primary-50"
        aria-pressed={show}
      >
        {show ? "Masquer" : "Afficher"}
      </button>
    </div>
  );
}
