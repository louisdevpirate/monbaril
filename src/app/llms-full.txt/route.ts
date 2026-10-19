import { construireLlmsFull } from "@/lib/seo/llms";

export const revalidate = 3600;

export async function GET() {
  return new Response(await construireLlmsFull(), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
