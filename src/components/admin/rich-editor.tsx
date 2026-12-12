"use client";

import { useEffect, useRef, useState } from "react";
import { Node, mergeAttributes } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import {
  Bold,
  CalendarCheck,
  Heading2,
  Heading3,
  Italic,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  Mail,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  Undo2,
} from "lucide-react";
import { docToMarkdown, markdownToDoc, type PMNode } from "@/lib/blog/editor-doc";
import { safeHref } from "@/lib/blog/markdown";
import { cn } from "@/lib/cn";

/*
 * Éditeur visuel des articles (façon traitement de texte). Il ne propose que ce que le blog sait
 * afficher : intertitres, gras, italique, liens, listes, citations, séparateur et encarts.
 * Le contenu est converti à chaque frappe dans le Markdown simplifié stocké en base (editor-doc.ts).
 */

/** Encart « Prendre rendez-vous » / « Me contacter », affiché comme un bloc dans l'éditeur. */
const Cta = Node.create({
  name: "cta",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,
  addAttributes() {
    return { kind: { default: "rendez-vous" } };
  },
  parseHTML() {
    return [{ tag: "div[data-cta]", getAttrs: (el) => ({ kind: (el as HTMLElement).dataset.cta === "contact" ? "contact" : "rendez-vous" }) }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const rdv = node.attrs.kind !== "contact";
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-cta": node.attrs.kind, class: "editor-cta", contenteditable: "false" }),
      rdv ? "Encart « Prendre rendez-vous »" : "Encart « Me contacter »",
    ];
  },
});

type Tool = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  run: (e: Editor) => void;
  active?: (e: Editor) => boolean;
};

const blockTools: Tool[] = [
  { label: "Paragraphe", icon: Pilcrow, run: (e) => e.chain().focus().setParagraph().run(), active: (e) => e.isActive("paragraph") && !e.isActive("blockquote") && !e.isActive("listItem") },
  { label: "Intertitre", icon: Heading2, run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(), active: (e) => e.isActive("heading", { level: 2 }) },
  { label: "Sous-titre", icon: Heading3, run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(), active: (e) => e.isActive("heading", { level: 3 }) },
];
const markTools: Tool[] = [
  { label: "Gras (Ctrl+B)", icon: Bold, run: (e) => e.chain().focus().toggleBold().run(), active: (e) => e.isActive("bold") },
  { label: "Italique (Ctrl+I)", icon: Italic, run: (e) => e.chain().focus().toggleItalic().run(), active: (e) => e.isActive("italic") },
];
const listTools: Tool[] = [
  { label: "Liste à puces", icon: List, run: (e) => e.chain().focus().toggleBulletList().run(), active: (e) => e.isActive("bulletList") },
  { label: "Liste numérotée", icon: ListOrdered, run: (e) => e.chain().focus().toggleOrderedList().run(), active: (e) => e.isActive("orderedList") },
  { label: "Citation", icon: Quote, run: (e) => e.chain().focus().toggleBlockquote().run(), active: (e) => e.isActive("blockquote") },
  { label: "Séparateur", icon: Minus, run: (e) => e.chain().focus().setHorizontalRule().run() },
];
const insertTools: Tool[] = [
  { label: "Insérer l'encart « Prendre rendez-vous »", icon: CalendarCheck, run: (e) => e.chain().focus().insertContent([{ type: "cta", attrs: { kind: "rendez-vous" } }, { type: "paragraph" }]).run() },
  { label: "Insérer l'encart « Me contacter »", icon: Mail, run: (e) => e.chain().focus().insertContent([{ type: "cta", attrs: { kind: "contact" } }, { type: "paragraph" }]).run() },
];

function ToolButton({ tool, editor, active }: { tool: Tool; editor: Editor; active: boolean }) {
  const Icon = tool.icon;
  return (
    <button
      type="button"
      title={tool.label}
      aria-label={tool.label}
      aria-pressed={tool.active ? active : undefined}
      onMouseDown={(ev) => ev.preventDefault()}
      onClick={() => tool.run(editor)}
      className={cn(
        "inline-flex size-9 items-center justify-center rounded-md text-secondary-700 hover:bg-white hover:text-primary-800",
        active && "bg-white text-primary-800 shadow-xs ring-1 ring-primary-200",
      )}
    >
      <Icon className="size-4" />
    </button>
  );
}

function Sep() {
  return <span aria-hidden="true" className="mx-1 h-6 w-px self-center bg-secondary-300" />;
}

function LinkBar({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [value, setValue] = useState<string>(() => (editor.getAttributes("link").href as string | undefined) ?? "https://");
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.select(), []);

  const apply = () => {
    const href = safeHref(value.trim());
    if (!href) {
      setError("Adresse invalide : commencez par https:// (ou / pour une page du site).");
      return;
    }
    const chain = editor.chain().focus().extendMarkRange("link");
    if (editor.state.selection.empty && !editor.isActive("link")) {
      chain.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
    } else {
      chain.setLink({ href }).run();
    }
    onClose();
  };

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-secondary-200 px-2 py-2">
      <label htmlFor="link-href" className="text-sm font-bold text-ink">Adresse du lien</label>
      <input
        ref={input}
        id="link-href"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            apply();
          }
          if (e.key === "Escape") onClose();
        }}
        className="min-w-0 flex-1 rounded-md border border-secondary-300 bg-white px-2 py-1 text-sm focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-200"
      />
      <button type="button" onClick={apply} className="rounded-full bg-primary-700 px-3 py-1 text-sm font-bold text-white hover:bg-primary-800">OK</button>
      <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-sm font-bold text-secondary-700 hover:bg-white">Annuler</button>
      {error && <p role="alert" className="w-full text-xs font-bold text-danger">{error}</p>}
    </div>
  );
}

export function RichEditor({
  initialMarkdown,
  onChange,
  labelledBy,
  describedBy,
}: {
  initialMarkdown: string;
  onChange: (markdown: string) => void;
  labelledBy?: string;
  describedBy?: string;
}) {
  const [linkOpen, setLinkOpen] = useState(false);
  const editor = useEditor({
    // Composant chargé uniquement côté navigateur (next/dynamic, ssr: false) : création immédiate.
    immediatelyRender: true,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        strike: false,
        underline: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https", protocols: ["mailto", "tel"] },
      }),
      Placeholder.configure({ placeholder: "Commencez à écrire votre article…" }),
      Cta,
    ],
    content: markdownToDoc(initialMarkdown),
    editorProps: {
      attributes: {
        class: "prose-article editor-surface min-h-[28rem] px-5 py-5 sm:px-8 focus:outline-none",
        role: "textbox",
        "aria-multiline": "true",
        ...(labelledBy ? { "aria-labelledby": labelledBy } : {}),
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
      },
    },
    onUpdate: ({ editor }) => onChange(docToMarkdown(editor.getJSON() as PMNode)),
  });

  // Ne re-rendre la barre d'outils que lorsque l'état actif des boutons change.
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return null;
      const all = [...blockTools, ...markTools, ...listTools];
      return {
        ...Object.fromEntries(all.map((t) => [t.label, t.active ? t.active(e) : false])),
        link: e.isActive("link"),
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
      } as Record<string, boolean>;
    },
  });

  if (!editor || !active) {
    return <div className="mt-2 min-h-[32rem] rounded-lg border border-secondary-300 bg-white" aria-busy="true" />;
  }

  return (
    <div className="mt-2 rounded-lg border border-secondary-300 bg-white shadow-xs focus-within:border-primary-600 focus-within:ring-2 focus-within:ring-primary-200">
      <div className="sticky top-0 z-10 rounded-t-lg border-b border-secondary-200 bg-secondary-50">
        <div role="toolbar" aria-label="Mise en forme" className="flex flex-wrap items-center gap-0.5 p-1.5">
          {blockTools.map((t) => <ToolButton key={t.label} tool={t} editor={editor} active={active[t.label]} />)}
          <Sep />
          {markTools.map((t) => <ToolButton key={t.label} tool={t} editor={editor} active={active[t.label]} />)}
          <ToolButton
            tool={{ label: "Lien (Ctrl+K)", icon: Link2, run: () => setLinkOpen(true), active: () => active.link }}
            editor={editor}
            active={active.link}
          />
          {active.link && (
            <ToolButton tool={{ label: "Retirer le lien", icon: Link2Off, run: (e) => e.chain().focus().extendMarkRange("link").unsetLink().run() }} editor={editor} active={false} />
          )}
          <Sep />
          {listTools.map((t) => <ToolButton key={t.label} tool={t} editor={editor} active={active[t.label]} />)}
          <Sep />
          {insertTools.map((t) => <ToolButton key={t.label} tool={t} editor={editor} active={false} />)}
          <span className="ml-auto flex">
            <button type="button" title="Annuler (Ctrl+Z)" aria-label="Annuler" disabled={!active.canUndo} onClick={() => editor.chain().focus().undo().run()} className="inline-flex size-9 items-center justify-center rounded-md text-secondary-700 hover:bg-white disabled:opacity-40">
              <Undo2 className="size-4" />
            </button>
            <button type="button" title="Rétablir (Ctrl+Maj+Z)" aria-label="Rétablir" disabled={!active.canRedo} onClick={() => editor.chain().focus().redo().run()} className="inline-flex size-9 items-center justify-center rounded-md text-secondary-700 hover:bg-white disabled:opacity-40">
              <Redo2 className="size-4" />
            </button>
          </span>
        </div>
        {linkOpen && <LinkBar editor={editor} onClose={() => setLinkOpen(false)} />}
      </div>
      <div
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
            e.preventDefault();
            setLinkOpen(true);
          }
        }}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
