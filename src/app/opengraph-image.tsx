import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { site } from "@/content/site";

/* Image de partage par défaut (LinkedIn, Facebook, messageries) ; les articles du blog ont la leur. */

export const alt = `${site.name} : ${site.tagline}, ${site.location.short}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const font = await readFile(join(process.cwd(), "src/assets/fonts/eb-garamond-latin-500-normal.woff"));

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#484e47", padding: "72px 80px", color: "#ffffff", fontFamily: "Garamond" }}>
        <div style={{ display: "flex", fontSize: 30, letterSpacing: 4, textTransform: "uppercase", color: "#f4d7c9" }}>
          Psychologie du travail · Coaching · Droit social
        </div>
        <div style={{ display: "flex", fontSize: 76, lineHeight: 1.1, color: "#eec1ac", maxWidth: 1000 }}>
          Coach en psychologie &amp; conseil en droit social
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 32, color: "#e9ede8" }}>
          <span>{site.founder} · {site.name}</span>
          <span>{site.location.short}</span>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Garamond", data: font, style: "normal", weight: 500 }] },
  );
}
