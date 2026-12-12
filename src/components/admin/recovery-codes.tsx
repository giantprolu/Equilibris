"use client";

import { useState } from "react";
import { btn } from "./ui";

export function RecoveryCodes({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);
  const text = `Codes de secours – back-office Equilibris\nChaque code ne sert qu'une fois.\n\n${codes.join("\n")}\n`;
  return (
    <div className="space-y-3 rounded-lg border border-accent-300 bg-accent-50 p-4">
      <p className="text-sm font-bold text-ink">
        Codes de secours : notez-les maintenant (gestionnaire de mots de passe ou papier rangé). Ils ne seront plus affichés.
      </p>
      <ul className="grid grid-cols-2 gap-2 font-mono text-[0.95rem]">
        {codes.map((c) => (
          <li key={c} className="rounded bg-white px-2 py-1 text-center">
            {c}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={btn.secondary}
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
          }}
        >
          {copied ? "Copiés" : "Copier"}
        </button>
        <a className={btn.secondary} download="codes-secours-equilibris.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}>
          Télécharger (.txt)
        </a>
      </div>
    </div>
  );
}
