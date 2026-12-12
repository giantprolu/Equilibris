"use client";

import { Alert, PendingProvider, SubmitButton, useActionForm } from "@/components/admin/forms";
import { RecoveryCodes } from "@/components/admin/recovery-codes";
import { regenerateRecoveryCodes } from "@/app/admin/_actions/auth";

export function RecoveryForm({ children }: { children: React.ReactNode }) {
  const { state, pending, onSubmit } = useActionForm(regenerateRecoveryCodes);
  const codes = state?.data?.codes as string[] | undefined;
  if (codes) {
    return (
      <div className="space-y-3">
        <Alert state={state} />
        <RecoveryCodes codes={codes} />
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <PendingProvider pending={pending}>
        <Alert state={state} />
        {children}
        <SubmitButton variant="secondary">Générer de nouveaux codes</SubmitButton>
      </PendingProvider>
    </form>
  );
}
