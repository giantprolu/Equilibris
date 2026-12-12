import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { LogOut } from "lucide-react";
import emblem from "@/assets/logo-embleme.png";
import { AdminNav } from "@/components/admin/nav";
import { requireAdmin } from "@/lib/admin/auth";
import { logout } from "../_actions/auth";

// Tout le back-office dépend de la session : rendu à chaque requête.
export const instant = false;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <aside className="bg-primary-900 px-4 py-4 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:flex-col lg:py-6">
        <div className="mb-4 flex items-center justify-between gap-3 lg:mb-8 lg:px-3">
          <Link href="/admin" className="flex items-center gap-3">
            <Image src={emblem} alt="" width={36} height={36} className="h-9 w-auto rounded-full bg-white/90 p-0.5" />
            <span>
              <span className="block font-display text-lg leading-tight text-accent-300">Equilibris</span>
              <span className="block text-xs text-primary-200">Back-office</span>
            </span>
          </Link>
          <form action={logout} className="lg:hidden">
            <button className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-bold text-primary-100 hover:bg-primary-700/60">
              <LogOut aria-hidden="true" className="size-4" /> Quitter
            </button>
          </form>
        </div>
        <AdminNav />
        <div className="mt-auto hidden space-y-2 px-3 lg:block">
          <Link href="/" className="block text-sm text-primary-200 hover:text-white">
            Voir le site
          </Link>
          <form action={logout}>
            <button className="inline-flex items-center gap-1.5 text-sm font-bold text-primary-100 hover:text-white">
              <LogOut aria-hidden="true" className="size-4" /> Se déconnecter
            </button>
          </form>
        </div>
      </aside>
      <main id="contenu" className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:py-10">
        <div className="mx-auto max-w-6xl">
          <Suspense fallback={<p className="text-ink-muted">Chargement…</p>}>
            <Guard>{children}</Guard>
          </Suspense>
        </div>
      </main>
    </div>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <>{children}</>;
}
