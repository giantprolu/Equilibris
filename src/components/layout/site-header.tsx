"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Menu, X } from "lucide-react";
import { mainNav } from "@/content/site";
import { cn } from "@/lib/cn";
import { buttonClasses } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Brand } from "./brand";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuId = useId();

  // Ferme le menu mobile à chaque changement de page.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const navLinks = mainNav.filter((l) => l.href !== "/");

  return (
    <header className="sticky top-0 z-40 border-b border-line/60 bg-canvas/90 backdrop-blur supports-[backdrop-filter]:bg-canvas/75">
      <Container className="flex h-20 items-center justify-between gap-6">
        <Brand />

        <nav aria-label="Navigation principale" className="hidden md:block">
          <ul className="flex items-center gap-1 lg:gap-2">
            {navLinks.map((link) => {
              const active = isActive(pathname, link.href);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative rounded-md px-3 py-2 text-[0.95rem] font-bold transition-colors duration-200",
                      active
                        ? "text-primary-800 after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-accent-400"
                        : "text-secondary-700 hover:text-primary-800",
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="hidden md:block">
          <Link href="/rendez-vous" className={buttonClasses("primary", "md")}>
            Prendre rendez-vous
          </Link>
        </div>

        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-full text-primary-900 hover:bg-primary-100 md:hidden"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen((v) => !v)}
        >
          <span className="sr-only">{open ? "Fermer le menu" : "Ouvrir le menu"}</span>
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </Container>

      <div
        id={menuId}
        hidden={!open}
        className="border-t border-line/60 bg-canvas md:hidden"
      >
        <nav aria-label="Navigation mobile">
          <Container className="py-4">
            <ul className="flex flex-col gap-1">
              {mainNav.map((link) => {
                const active = isActive(pathname, link.href);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-12 items-center rounded-lg px-3 text-lg font-bold",
                        active
                          ? "bg-primary-100 text-primary-900"
                          : "text-secondary-800 hover:bg-primary-50",
                      )}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Link
              href="/rendez-vous"
              className={buttonClasses("primary", "lg", "mt-4 w-full")}
            >
              Prendre rendez-vous
            </Link>
          </Container>
        </nav>
      </div>
    </header>
  );
}
