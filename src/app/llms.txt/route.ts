import { construireLlmsTxt } from "@/lib/seo/llms";

// Regénéré toutes les heures : un prix ou un guide ajouté apparaît sans déploiement.
export const revalidate = 3600;

export async function GET() {
  return new Response(await construireLlmsTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
