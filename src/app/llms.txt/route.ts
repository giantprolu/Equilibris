import { faq } from "@/content/faq";
import { services } from "@/content/services";
import { mainNav, site } from "@/content/site";
import { listPublished } from "@/lib/blog/posts";
import { absoluteUrl } from "@/lib/seo";

/** /llms.txt : résumé du site en Markdown pour les assistants IA (ChatGPT, Perplexity, Claude…). */
export async function GET() {
  const posts = await listPublished();
  const body = [
    `# ${site.name}`,
    "",
    `> ${site.description}`,
    "",
    `${site.founder}, coach en psychologie du travail et conseil en droit social. Cabinet à ${site.location.city}, ${site.location.area}. Séances au cabinet, dans les locaux des entreprises ou en visio.`,
    `Téléphone : ${site.phone.display}. Email : ${site.email}. Rendez-vous en ligne : ${absoluteUrl("/rendez-vous")}`,
    "",
    "## Pages",
    ...mainNav.map((l) => `- [${l.label}](${absoluteUrl(l.href)})`),
    `- [Prendre rendez-vous](${absoluteUrl("/rendez-vous")})`,
    "",
    "## Services",
    ...services.map((s) => `- [${s.title}](${absoluteUrl(`/services#${s.id}`)}) : ${s.summary}`),
    "",
    "## Questions fréquentes",
    ...faq.flatMap((f) => [`### ${f.question}`, f.answer, ""]),
    ...(posts.length
      ? ["## Articles du blog", ...posts.slice(0, 30).map((p) => `- [${p.title}](${absoluteUrl(`/blog/${p.slug}`)}) : ${p.excerpt}`), ""]
      : []),
  ].join("\n");

  return new Response(body, { headers: { "content-type": "text/markdown; charset=utf-8" } });
}
