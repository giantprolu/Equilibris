"use client";

import { useRef, useState } from "react";
import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Megaphone, Quote } from "lucide-react";
import { blogCategories } from "@/content/blog";
import { parseMarkdown, readingMinutes, slugify } from "@/lib/blog/markdown";
import { cn } from "@/lib/cn";
import { Prose } from "@/components/blog/prose";
import { Alert, PendingProvider, SubmitButton, useActionForm } from "./forms";
import { savePost } from "@/app/admin/_actions/blog";

const inputClass =
  "block w-full rounded-lg border border-secondary-300 bg-white px-3 py-2 text-[0.95rem] text-ink shadow-xs " +
  "placeholder:text-secondary-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-200";
const labelClass = "mb-1 block text-sm font-bold text-ink";

export type EditorPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  seo_title: string | null;
  category: string;
  body: string;
  status: "draft" | "published";
  /** AAAA-MM-JJ (Paris) de la date de publication, si l'article en a une. */
  publish_day: string | null;
  scheduled: boolean;
};

function Counter({ value, min, max }: { value: number; min?: number; max: number }) {
  const bad = value > max || (min !== undefined && value > 0 && value < min);
  return (
    <span className={cn("text-xs tabular-nums", bad ? "font-bold text-danger" : "text-ink-muted")}>
      {value} / {max}
    </span>
  );
}

const tools: { label: string; icon: React.ComponentType<{ className?: string }>; apply: (sel: string) => { text: string; block?: boolean } }[] = [
  { label: "Intertitre", icon: Heading2, apply: (s) => ({ text: `## ${s || "Intertitre"}`, block: true }) },
  { label: "Sous-titre", icon: Heading3, apply: (s) => ({ text: `### ${s || "Sous-titre"}`, block: true }) },
  { label: "Gras", icon: Bold, apply: (s) => ({ text: `**${s || "texte en gras"}**` }) },
  { label: "Italique", icon: Italic, apply: (s) => ({ text: `*${s || "texte en italique"}*` }) },
  { label: "Lien", icon: Link2, apply: (s) => ({ text: `[${s || "texte du lien"}](https://)` }) },
  { label: "Liste à puces", icon: List, apply: (s) => ({ text: (s || "premier point\nsecond point").split("\n").map((l) => `- ${l}`).join("\n"), block: true }) },
  { label: "Liste numérotée", icon: ListOrdered, apply: (s) => ({ text: (s || "première étape\ndeuxième étape").split("\n").map((l, i) => `${i + 1}. ${l}`).join("\n"), block: true }) },
  { label: "Citation", icon: Quote, apply: (s) => ({ text: `> ${s || "Citation"}`, block: true }) },
  { label: "Encart « Prendre rendez-vous »", icon: Megaphone, apply: () => ({ text: "[[rendez-vous]]", block: true }) },
];

export function PostEditor({ post, siteUrl }: { post?: EditorPost; siteUrl: string }) {
  const { state, pending, onSubmit } = useActionForm(savePost);
  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(post?.slug));
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [seoTitle, setSeoTitle] = useState(post?.seo_title ?? "");
  const [body, setBody] = useState(post?.body ?? "");
  const [tab, setTab] = useState<"write" | "preview">("write");
  const area = useRef<HTMLTextAreaElement>(null);

  const published = post?.status === "published";
  const effectiveSlug = slugify(slugTouched ? slug : title) || "adresse-de-l-article";
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;

  const insert = (apply: (typeof tools)[number]["apply"]) => {
    const el = area.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    const { text, block } = apply(body.slice(a, b));
    const before = body.slice(0, a);
    const after = body.slice(b);
    const pre = block && before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const post_ = block && after && !after.startsWith("\n\n") ? (after.startsWith("\n") ? "\n" : "\n\n") : "";
    const next = before + pre + text + post_ + after;
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = before.length + pre.length + text.length;
      el.setSelectionRange(pos, pos);
    });
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <PendingProvider pending={pending}>
        {post && <input type="hidden" name="id" value={post.id} />}
        <Alert state={state} />

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-5 rounded-card border border-line/80 bg-surface p-5 shadow-card sm:p-6">
            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="title" className={labelClass}>Titre</label>
                <Counter value={title.length} max={160} />
              </div>
              <input
                id="title"
                name="title"
                required
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Burn-out : 5 signaux à ne pas négliger"
                className={inputClass}
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="excerpt" className={labelClass}>Chapô</label>
                <Counter value={excerpt.length} min={50} max={160} />
              </div>
              <textarea
                id="excerpt"
                name="excerpt"
                rows={3}
                maxLength={320}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                className={inputClass}
                aria-describedby="excerpt-aide"
              />
              <p id="excerpt-aide" className="mt-1 text-xs text-ink-muted">
                Deux phrases qui donnent envie de lire. Affiché sous le titre et repris par Google : idéalement entre 50 et 160 caractères.
              </p>
            </div>

            <div>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <span className={labelClass} id="texte-label">Texte</span>
                <div role="tablist" aria-label="Mode d'affichage" className="inline-flex rounded-full bg-secondary-100 p-1 text-sm">
                  {(["write", "preview"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      role="tab"
                      aria-selected={tab === t}
                      onClick={() => setTab(t)}
                      className={cn("rounded-full px-4 py-1.5 font-bold", tab === t ? "bg-white text-primary-800 shadow-xs" : "text-secondary-700")}
                    >
                      {t === "write" ? "Écrire" : "Aperçu"}
                    </button>
                  ))}
                </div>
              </div>

              <div className={cn(tab !== "write" && "hidden")}>
                <div role="toolbar" aria-label="Mise en forme" className="mt-2 flex flex-wrap gap-1 rounded-t-lg border border-b-0 border-secondary-300 bg-secondary-50 p-1.5">
                  {tools.map(({ label, icon: Icon, apply }) => (
                    <button
                      key={label}
                      type="button"
                      title={label}
                      aria-label={label}
                      onClick={() => insert(apply)}
                      className="inline-flex size-9 items-center justify-center rounded-md text-secondary-700 hover:bg-white hover:text-primary-800"
                    >
                      <Icon className="size-4" />
                    </button>
                  ))}
                </div>
                <textarea
                  ref={area}
                  id="body"
                  name="body"
                  rows={24}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  aria-labelledby="texte-label"
                  aria-describedby="texte-aide"
                  className={cn(inputClass, "rounded-t-none font-mono text-[0.9rem] leading-relaxed")}
                />
                <p id="texte-aide" className="mt-1 text-xs text-ink-muted">
                  {words} mots · {readingMinutes(body)} min de lecture. Une ligne vide sépare les paragraphes.
                  Un encart « Prendre rendez-vous » est ajouté en fin d&apos;article s&apos;il n&apos;y en a pas déjà un.
                </p>
              </div>

              {tab === "preview" && (
                <div className="mt-2 rounded-lg border border-line bg-canvas p-5 sm:p-8">
                  <h1 className="text-4xl text-primary-900">{title || "Titre de l'article"}</h1>
                  {excerpt && <p className="mt-4 text-xl text-secondary-800">{excerpt}</p>}
                  <div className="mt-8">
                    {body.trim() ? <Prose blocks={parseMarkdown(body)} /> : <p className="text-ink-muted">Le texte apparaîtra ici.</p>}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <section className="space-y-4 rounded-card border border-line/80 bg-surface p-5 shadow-card">
              <h2 className="text-xl text-ink">Publication</h2>
              <p className="text-sm">
                Statut :{" "}
                <strong className={published ? "text-primary-800" : "text-accent-800"}>
                  {published ? (post?.scheduled ? `programmé le ${post.publish_day?.split("-").reverse().join("/")}` : "en ligne") : "brouillon"}
                </strong>
              </p>
              <div>
                <label htmlFor="category" className={labelClass}>Rubrique</label>
                <select id="category" name="category" required defaultValue={post?.category ?? ""} className={inputClass}>
                  <option value="" disabled>Choisir…</option>
                  {Object.entries(blogCategories).map(([k, c]) => (
                    <option key={k} value={k}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="publish_on" className={labelClass}>Date de publication</label>
                <input id="publish_on" name="publish_on" type="date" defaultValue={post?.scheduled ? (post.publish_day ?? "") : ""} className={inputClass} aria-describedby="publish-aide" />
                <p id="publish-aide" className="mt-1 text-xs text-ink-muted">Vide : dès la publication. Une date future programme la mise en ligne (vers minuit).</p>
              </div>
              <div className="flex flex-col gap-2 border-t border-line pt-4">
                <SubmitButton name="intent" value="publish" pendingLabel="Enregistrement…">
                  {published ? "Mettre à jour l'article en ligne" : "Publier"}
                </SubmitButton>
                {!published && (
                  <SubmitButton name="intent" value="save" variant="secondary">
                    Enregistrer le brouillon
                  </SubmitButton>
                )}
                {published && (
                  <SubmitButton name="intent" value="unpublish" variant="ghost">
                    Retirer du site (brouillon)
                  </SubmitButton>
                )}
              </div>
            </section>

            <section className="space-y-4 rounded-card border border-line/80 bg-surface p-5 shadow-card">
              <h2 className="text-xl text-ink">Référencement</h2>
              <div>
                <label htmlFor="slug" className={labelClass}>Adresse</label>
                <input
                  id="slug"
                  name="slug"
                  value={slugTouched ? slug : slugify(title)}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  className={inputClass}
                  aria-describedby="slug-aide"
                />
                <p id="slug-aide" className="mt-1 break-all text-xs text-ink-muted">
                  {siteUrl.replace(/^https?:\/\//, "")}/blog/<strong>{effectiveSlug}</strong>
                  {published && " · si vous la changez, l'ancienne adresse redirigera vers la nouvelle."}
                </p>
              </div>
              <div>
                <div className="flex items-baseline justify-between">
                  <label htmlFor="seo_title" className={labelClass}>Titre pour Google</label>
                  <Counter value={(seoTitle || title).length + 24} max={70} />
                </div>
                <input id="seo_title" name="seo_title" maxLength={70} value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} placeholder="Facultatif : par défaut, le titre" className={inputClass} />
              </div>
              <div aria-label="Aperçu dans Google" className="rounded-lg border border-line bg-white p-3">
                <p className="text-xs text-ink-muted">Aperçu dans Google</p>
                <p className="mt-1 truncate text-xs text-secondary-700">{siteUrl.replace(/^https?:\/\//, "")} › blog</p>
                <p className="line-clamp-2 text-[1.05rem] leading-snug text-[#1a0dab]">{(seoTitle || title || "Titre de l'article") + " · Equilibris Consulting"}</p>
                <p className="mt-0.5 line-clamp-3 text-xs text-secondary-700">{excerpt || "Le chapô sert de description."}</p>
              </div>
            </section>
          </div>
        </div>
      </PendingProvider>
    </form>
  );
}
