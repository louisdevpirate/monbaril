import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { prixAffiche } from "@/lib/catalog/prix";
import { supabaseConfig } from "@/lib/supabase/config";

/**
 * Lectures du catalogue pour le rendu serveur.
 *
 * `cache` de React mutualise les requêtes d'un même rendu : le layout (qui
 * fabrique le <title>) et la page (qui affiche la collection) lisent la même
 * ligne sans interroger deux fois la base.
 */
const supabase = () => createClient(supabaseConfig.url, supabaseConfig.anonKey);

export interface CatalogCategory {
  id: string;
  title: string;
  slug: string;
  description: string;
  image: string;
}

export interface CatalogProduct {
  id: string;
  title: string;
  slug: string;
  price: number;
  image: string;
  categoryid: string;
  categoryId: string;
  description: string;
}

export const getCategoryBySlug = cache(async (slug: string) => {
  const { data } = await supabase()
    .from("categories")
    .select("id, title, slug, description, image")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  return (data as CatalogCategory | null) ?? null;
});

export const getProductsOfCategory = cache(async (categoryId: string) => {
  const { data } = await supabase()
    .from("products")
    .select("id, title, slug, price, image, categoryid, description")
    .eq("categoryid", categoryId)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  // `categoryId` double `categoryid` : les cartes produit attendent la forme camelCase.
  return (data ?? []).map((product) => ({
    ...product,
    price: prixAffiche(product),
    categoryId: product.categoryid,
  })) as CatalogProduct[];
});
