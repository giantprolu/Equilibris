import { getSession } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/clients";
import { getDoc } from "@/lib/admin/billing/repo";
import { renderPdf } from "@/lib/admin/billing/pdf";
import { getSeller } from "@/lib/admin/settings";

export async function GET(_req: Request, ctx: RouteContext<"/admin/facturation/[id]/pdf">): Promise<Response> {
  if (!(await getSession())) return new Response("Non autorisé", { status: 401 });
  const { id } = await ctx.params;
  const doc = isUuid(id) ? await getDoc(id) : null;
  if (!doc) return new Response("Introuvable", { status: 404 });
  // Pièce émise : identité du cabinet figée à l'émission. Brouillon : réglages actuels.
  const seller = doc.seller_snapshot ?? (await getSeller());
  const bytes = await renderPdf(doc, seller);
  const name = doc.number ?? `brouillon-${doc.kind}`;
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${name}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
