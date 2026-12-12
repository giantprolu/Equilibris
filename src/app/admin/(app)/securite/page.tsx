import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { db } from "@/lib/booking/db";
import { prepareEnrolment } from "@/lib/admin/enrol";
import { dateTime } from "@/lib/admin/format";
import { ActionForm, ButtonForm, PasswordInput, SubmitButton } from "@/components/admin/forms";
import { TotpEnrol } from "@/components/admin/totp-enrol";
import { Badge, Field, PageHeader, Panel, inputClass } from "@/components/admin/ui";
import { changePassword, changeTotpDevice, revokeOtherSessions } from "@/app/admin/_actions/auth";
import { RecoveryForm } from "./recovery-form";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Sécurité" };

const EVENTS: Record<string, string> = {
  login_ok: "Connexion",
  login_fail: "Échec de connexion",
  setup: "Création du compte",
  password_changed: "Mot de passe changé",
  recovery_code_used: "Code de secours utilisé",
  recovery_codes_regenerated: "Codes de secours renouvelés",
  totp_changed: "Application d'authentification changée",
  sessions_revoked: "Autres appareils déconnectés",
};

export default async function SecurityPage() {
  const me = await requireAdmin();
  const sql = db();
  const [sessions, events, account] = await Promise.all([
    sql`SELECT token_hash, created_at, last_seen_at, user_agent, ip_hint FROM admin_sessions WHERE expires_at > now() ORDER BY last_seen_at DESC`,
    sql`SELECT at, kind, detail FROM admin_auth_events ORDER BY at DESC LIMIT 20`,
    sql`SELECT jsonb_array_length(recovery_codes) AS left FROM admin_account WHERE id = 1`,
  ]);
  const enrol = await prepareEnrolment(me.email);
  // Plusieurs formulaires sur la page : identifiants préfixés pour garder des id uniques.
  const codeField = (p: string) => (
    <Field label="Code actuel de l'application" name={`${p}-code`}>
      <input id={`${p}-code`} name="code" inputMode="numeric" autoComplete="one-time-code" required className={inputClass} />
    </Field>
  );
  const currentField = (p: string) => (
    <Field label="Mot de passe actuel" name={`${p}-current`}>
      <PasswordInput id={`${p}-current`} name="current" autoComplete="current-password" required className={inputClass} />
    </Field>
  );

  return (
    <>
      <PageHeader title="Sécurité" description={`Connectée en tant que ${me.email}.`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Mot de passe">
          <ActionForm action={changePassword}>
            {currentField("pw")}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nouveau (12 caractères min.)" name="password">
                <PasswordInput id="password" name="password" autoComplete="new-password" minLength={12} required className={inputClass} />
              </Field>
              <Field label="Confirmation" name="confirm">
                <PasswordInput id="confirm" name="confirm" autoComplete="new-password" minLength={12} required className={inputClass} />
              </Field>
            </div>
            {codeField("pw")}
            <SubmitButton>Changer le mot de passe</SubmitButton>
          </ActionForm>
        </Panel>

        <Panel title="Codes de secours" actions={<Badge tone={Number(account[0]?.left) > 3 ? "sage" : "danger"}>{account[0]?.left ?? 0} restant(s)</Badge>}>
          <p className="mb-4 text-sm text-ink-muted">Ils remplacent le code du téléphone en cas de perte. Chacun ne sert qu&apos;une fois.</p>
          <RecoveryForm>
            {currentField("rc")}
            {codeField("rc")}
          </RecoveryForm>
        </Panel>

        <Panel title="Changer de téléphone" className="lg:col-span-2">
          <ActionForm action={changeTotpDevice}>
            <input type="hidden" name="secret" value={enrol.sealed} />
            <TotpEnrol qrSvg={enrol.qrSvg} secretGrouped={enrol.secretGrouped} />
            <div className="grid gap-4 sm:grid-cols-2">
              {currentField("dev")}
              <Field label="Code affiché par le nouveau téléphone" name="newcode">
                <input id="newcode" name="newcode" inputMode="numeric" autoComplete="one-time-code" required className={inputClass} />
              </Field>
            </div>
            <SubmitButton>Remplacer l&apos;application d&apos;authentification</SubmitButton>
          </ActionForm>
        </Panel>

        <Panel title="Appareils connectés" actions={<ButtonForm action={revokeOtherSessions} label="Déconnecter les autres" variant="ghost" />}>
          <ul className="divide-y divide-line/70 text-sm">
            {sessions.map((s) => (
              <li key={s.token_hash as string} className="py-2">
                <p className="font-bold">
                  {describeAgent(s.user_agent as string)} {s.token_hash === me.tokenHash && <Badge tone="sage">cet appareil</Badge>}
                </p>
                <p className="text-ink-muted">Connecté {dateTime(s.created_at as Date)} · actif {dateTime(s.last_seen_at as Date)} · {s.ip_hint as string}</p>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Journal">
          <ul className="divide-y divide-line/70 text-sm">
            {events.map((e, i) => (
              <li key={i} className="flex justify-between gap-2 py-2">
                <span className={e.kind === "login_fail" ? "text-danger" : ""}>
                  {EVENTS[e.kind as string] ?? e.kind}
                  {e.detail ? <span className="text-ink-muted"> · {e.detail as string}</span> : null}
                </span>
                <span className="text-ink-muted">{dateTime(e.at as Date)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

function describeAgent(ua: string | null): string {
  if (!ua) return "Appareil inconnu";
  const os = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Autre";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Navigateur";
  return `${browser} sur ${os}`;
}
