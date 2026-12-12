/* Bloc « scannez ce QR code » (composant serveur). */
export function TotpEnrol({ qrSvg, secretGrouped }: { qrSvg: string; secretGrouped: string }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div
        className="size-44 shrink-0 rounded-lg border border-line bg-white p-2 [&_svg]:size-full"
        role="img"
        aria-label="QR code à scanner avec l'application d'authentification"
        dangerouslySetInnerHTML={{ __html: qrSvg }}
      />
      <div className="space-y-2 text-sm text-ink-muted">
        <p>
          Ouvrez votre application d&apos;authentification (Mots de passe d&apos;iPhone, Google Authenticator, 1Password,
          Microsoft Authenticator…), ajoutez un compte et scannez ce QR code.
        </p>
        <p>
          Sans appareil photo, saisissez cette clé :<br />
          <code className="mt-1 inline-block rounded bg-secondary-50 px-2 py-1 font-mono text-ink select-all">{secretGrouped}</code>
        </p>
      </div>
    </div>
  );
}
