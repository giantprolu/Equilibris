import Image from "next/image";
import Link from "next/link";
import embleme from "@/assets/logo-embleme.png";
import { site } from "@/content/site";

export function Brand() {
  return (
    <Link
      href="/"
      className="group flex items-center gap-3 rounded-lg"
      aria-label={`${site.name}, retour à l'accueil`}
    >
      <Image
        src={embleme}
        alt=""
        width={44}
        height={44}
        className="size-11 rounded-lg"
        priority
      />
      <span className="flex flex-col leading-none">
        <span className="font-display text-xl font-medium tracking-wide text-primary-900">
          Equilibris
        </span>
        <span className="mt-1 text-[0.7rem] font-bold uppercase tracking-[0.2em] text-accent-700">
          Consulting
        </span>
      </span>
    </Link>
  );
}
