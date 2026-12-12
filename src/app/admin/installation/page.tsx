import type { Metadata } from "next";
import { Suspense } from "react";
import { getAccount, getSession, setupTokenValid } from "@/lib/admin/auth";
import { backofficeKeyConfigured } from "@/lib/admin/crypto";
import { prepareEnrolment } from "@/lib/admin/enrol";
import { TotpEnrol } from "@/components/admin/totp-enrol";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Installation" };

export default function SetupPage({ searchParams }: PageProps<"/admin/installation">) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl rounded-card border border-line/80 bg-surface p-8 shadow-card">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-accent-700">Back-office Equilibris</p>
        <h1 className="mb-6 text-3xl">Création du compte</h1>
        <Suspense fallback={<p className="text-ink-muted">Chargement…</p>}>
          <Setup searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function Setup({ searchParams }: { searchParams: PageProps<"/admin/installation">["searchParams"] }) {
  const t = (await searchParams).t;
  const token = typeof t === "string" ? t : null;
  if (!process.env.DATABASE_URL || !backofficeKeyConfigured()) {
    return <p className="text-ink-muted">Configuration incomplète : DATABASE_URL et BACKOFFICE_KEY doivent être définis.</p>;
  }
  if (await getAccount()) {
    // Juste après la création, l'action pose le cookie et la page se recharge : on garde le même
    // composant pour qu'il continue d'afficher les codes de secours.
    if (await getSession()) return <SetupForm token="" sealed="" done />;
    return (
      <p className="text-ink-muted">
        Le compte existe déjà. <a href="/admin/connexion" className="font-bold text-primary-800 underline">Se connecter</a>
      </p>
    );
  }
  if (!setupTokenValid(token)) {
    return <p className="text-ink-muted">Ce lien d&apos;installation n&apos;est pas valable.</p>;
  }
  const enrol = await prepareEnrolment("Vanessa");
  return (
    <SetupForm token={token!} sealed={enrol.sealed}>
      <TotpEnrol qrSvg={enrol.qrSvg} secretGrouped={enrol.secretGrouped} />
    </SetupForm>
  );
}
