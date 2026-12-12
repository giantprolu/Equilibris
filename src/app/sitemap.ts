import type { MetadataRoute } from "next";
import { listPublished } from "@/lib/blog/posts";
import { absoluteUrl } from "@/lib/seo";

const pages: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/services", priority: 0.9 },
  { path: "/rendez-vous", priority: 0.9 },
  { path: "/qui-suis-je", priority: 0.8 },
  { path: "/methode", priority: 0.7 },
  { path: "/contact", priority: 0.8 },
  { path: "/blog", priority: 0.7 },
  { path: "/mentions-legales", priority: 0.1 },
  { path: "/politique-confidentialite", priority: 0.1 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await listPublished();
  return [
    ...pages.map((p) => ({ url: absoluteUrl(p.path), priority: p.priority })),
    ...posts.map((p) => ({
      url: absoluteUrl(`/blog/${p.slug}`),
      lastModified: p.modified_at,
      priority: 0.6,
    })),
  ];
}
