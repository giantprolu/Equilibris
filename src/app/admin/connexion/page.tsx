import type { Metadata } from "next";
import Image from "next/image";
import emblem from "@/assets/logo-embleme.png";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-card border border-line/80 bg-surface p-8 shadow-card">
        <div className="mb-6 flex items-center gap-3">
          <Image src={emblem} alt="" width={44} height={44} className="h-11 w-auto" />
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-accent-700">Equilibris</p>
            <h1 className="text-2xl">Back-office</h1>
          </div>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
