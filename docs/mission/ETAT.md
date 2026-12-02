# État de mission — 02/12/2026

Lire `docs/mission/RECEPTION.md` : il fait foi.

## Reprise
- Recette : `node tests/outils/recette.mjs` (97 scénarios), `node tests/e2e/parcours.mjs`, `npx vitest run`.
- Tant que la recette compile dans `.next-test`, aucun autre `next build` en parallèle.
- Fichiers du fondateur hors suivi, à ne pas commiter : `src/app/(pages)/blog/page.tsx`, `src/lib/seo/agent-markdown.ts`, `public/images/logo/`, `AGENTS.md`.

## Reste à faire
- Corrections design de la vitrine : voir RECEPTION.md, « Ouvert côté design ». Configurateur et tunnel faits, recette 97/97 et parcours rejoués le 02/12.
- Décisions du fondateur : RECEPTION.md, section « Décisions ».
