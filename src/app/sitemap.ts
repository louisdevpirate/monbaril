import { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "@/lib/supabase/config";
import { ARTICLES, derniereModification } from "@/lib/blog/articles";

const baseUrl = "https://www.monbaril.fr";

export const revalidate = 3600; // régénère le sitemap toutes les heures

/**
 * Date de la dernière modification de fond de chaque page statique.
 *
 * Elle était fixée à « maintenant » à chaque régénération : un lastmod qui
 * change toutes les heures sans que le texte bouge finit ignoré par Google,
 * y compris quand il annonce une vraie mise à jour. Ces dates sont à relever
 * à la main quand le contenu d'une page change réellement.
 */
const STATIC_PAGES: {
  path: string;
  modifiee: string;
  changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
  priority: number;
}[] = [
  { path: "", modifiee: "2026-11-30", changeFrequency: "weekly", priority: 1.0 },
  { path: "/configurateur", modifiee: "2026-11-30", changeFrequency: "monthly", priority: 0.9 },
  { path: "/custom", modifiee: "2026-11-30", changeFrequency: "monthly", priority: 0.9 },
  { path: "/signature", modifiee: "2026-11-30", changeFrequency: "monthly", priority: 0.6 },
  { path: "/aide", modifiee: "2026-11-30", changeFrequency: "monthly", priority: 0.4 },
  { path: "/categories", modifiee: "2026-11-30", changeFrequency: "weekly", priority: 0.9 },
  { path: "/pro", modifiee: "2026-11-30", changeFrequency: "monthly", priority: 0.9 },
  { path: "/about", modifiee: "2026-11-30", changeFrequency: "monthly", priority: 0.7 },
  { path: "/contact", modifiee: "2026-11-30", changeFrequency: "monthly", priority: 0.6 },
  { path: "/faq", modifiee: "2026-11-30", changeFrequency: "monthly", priority: 0.6 },
  { path: "/terms", modifiee: "2026-11-30", changeFrequency: "yearly", priority: 0.3 },
  { path: "/privacy", modifiee: "2026-11-30", changeFrequency: "yearly", priority: 0.3 },
  { path: "/mentions-legales", modifiee: "2026-11-30", changeFrequency: "yearly", priority: 0.3 },
  // /login, /signup et /careers n'y figurent pas volontairement : un formulaire
  // derrière lequel il n'y a rien à lire, ou une page de quelques lignes, finit
  // en « explorée / détectée, actuellement non indexée » et dilue le budget
  // d'exploration sans jamais rapporter une visite.
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createClient(supabaseConfig.url, supabaseConfig.anonKey);

  const staticPages: MetadataRoute.Sitemap = STATIC_PAGES.map((page) => ({
    url: `${baseUrl}${page.path}`,
    lastModified: new Date(`${page.modifiee}T08:00:00+02:00`),
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));

  // La date réelle de l'article, pas celle du build.
  const blogPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/blog`,
      lastModified: ARTICLES[0] ? new Date(derniereModification(ARTICLES[0])) : new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    ...ARTICLES.map((article) => ({
      url: `${baseUrl}/blog/${article.slug}`,
      lastModified: new Date(derniereModification(article)),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];

  const [{ data: categories }, { data: products }] = await Promise.all([
    supabase
      .from("categories")
      .select("slug, created_at")
      .eq("is_active", true),
    supabase
      .from("products")
      .select("slug, created_at")
      .eq("is_active", true),
  ]);

  const categoryPages: MetadataRoute.Sitemap = (categories ?? []).map((c) => ({
    url: `${baseUrl}/categories/${c.slug}`,
    lastModified: c.created_at ? new Date(c.created_at) : new Date(),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const productPages: MetadataRoute.Sitemap = (products ?? []).map((p) => ({
    url: `${baseUrl}/products/${p.slug}`,
    lastModified: p.created_at ? new Date(p.created_at) : new Date(),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticPages, ...blogPages, ...categoryPages, ...productPages];
}
