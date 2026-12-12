"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/admin/forms";
import { requireAdmin } from "@/lib/admin/auth";
import { DuplicateSlug, createPost, deletePost, getPost, parsePostForm, publishProblems, updatePost } from "@/lib/admin/blog";
import { isUuid } from "@/lib/admin/clients";
import { BLOG_TAG } from "@/lib/blog/posts";

const refresh = () => {
  updateTag(BLOG_TAG);
  revalidatePath("/admin/blog", "layout");
};

export async function savePost(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const intent = String(fd.get("intent") ?? "save");
  if (id && !isUuid(id)) return { error: "Article introuvable." };

  const parsed = parsePostForm(fd);
  if (!parsed.ok) return { error: parsed.error };

  if (intent === "publish") {
    const issues = publishProblems(parsed.data);
    if (issues.length) return { error: `Avant de publier, complétez ${issues.join(" et ")}. Le brouillon n'a pas été enregistré : cliquez sur « Enregistrer le brouillon » pour le garder.` };
  }

  let target = id;
  try {
    if (!target) target = await createPost(parsed.data);
    await updatePost(target, parsed.data, intent === "publish" ? true : intent === "unpublish" ? false : undefined);
  } catch (err) {
    if (err instanceof DuplicateSlug) return { error: "Un autre article utilise déjà cette adresse. Modifiez-la." };
    throw err;
  }
  refresh();
  if (!id) redirect(`/admin/blog/${target}?ok=${intent}`);

  const post = await getPost(target);
  const msg =
    intent === "publish"
      ? post?.published_at && post.published_at > new Date()
        ? "Publication programmée."
        : "Article publié et visible sur le site."
      : intent === "unpublish"
        ? "Article retiré du site, repassé en brouillon."
        : post?.status === "published"
          ? "Modifications enregistrées et en ligne."
          : "Brouillon enregistré.";
  return { ok: msg, data: { slug: post?.slug ?? "" } };
}

export async function removePost(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  if (!isUuid(id)) return { error: "Article introuvable." };
  await deletePost(id);
  refresh();
  redirect("/admin/blog");
}
