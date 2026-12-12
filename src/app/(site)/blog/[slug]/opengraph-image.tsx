import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { blogCategories } from "@/content/blog";
import { site } from "@/content/site";
import { getPublishedBySlug } from "@/lib/blog/posts";

/* Image de partage (LinkedIn, Facebook, messageries) générée à partir du titre de l'article. */

export const alt = `Article du blog ${site.name}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const found = await getPublishedBySlug(slug);
  const post = found && "post" in found ? found.post : null;
  const font = await readFile(join(process.cwd(), "src/assets/fonts/eb-garamond-latin-500-normal.woff"));
  const title = post?.title ?? `Blog ${site.name}`;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#484e47", padding: "72px 80px", color: "#ffffff", fontFamily: "Garamond" }}>
        <div style={{ display: "flex", fontSize: 30, letterSpacing: 4, textTransform: "uppercase", color: "#f4d7c9" }}>
          {post ? blogCategories[post.category].label : "Blog"}
        </div>
        <div style={{ display: "flex", fontSize: title.length > 80 ? 58 : 72, lineHeight: 1.1, color: "#eec1ac", maxWidth: 1000 }}>{title}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 32, color: "#e9ede8" }}>
          <span>{site.founder}</span>
          <span>{site.name}</span>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Garamond", data: font, style: "normal", weight: 500 }] },
  );
}
