import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  // Les aperçus Vercel ne doivent pas être indexés : seule la production l'est.
  const production = !process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production";
  return {
    rules: production
      ? [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/rendez-vous/annuler"] }]
      : [{ userAgent: "*", disallow: "/" }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
