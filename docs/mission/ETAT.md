# État de mission — 02/12/2026

Lire `docs/mission/RECEPTION.md` : il fait foi.

## Reprise
- Recette : `node tests/outils/recette.mjs` (99 scénarios), `node tests/e2e/parcours.mjs`, `npx vitest run`.
- Tant que la recette compile dans `.next-test`, aucun autre `next build` en parallèle.
- Fichiers du fondateur hors suivi, à ne pas commiter : `src/app/(pages)/blog/page.tsx`, `src/lib/seo/agent-markdown.ts`, `public/images/logo/`, `AGENTS.md`.

## Formulaires publics — anti-spam (08/12)
- Spam reçu le 07/12 par /contact en production (domaine jetable, lien vers un faux « catalogue »). En production (`main`), /api/contact insérait nom et message sans échappement dans le mail HTML.
- Correctif production : branche `fix/formulaires-anti-spam` (tirée de `main`, copie de travail `../monbaril-hotfix`), à déployer par le fondateur. Échappement, listes fermées, pot de miel, délai de 3 s, liens neutralisés et mail marqué [À VÉRIFIER], limite par IP et par adresse.
- Ici : `src/lib/commerce/antispam.ts` (testé par `tests/unit/antispam.test.ts`). Nom et société avec lien refusés (422), robots écartés sans le savoir (DEV-0000 / SAV-0000), liens désamorcés dans les mails de gestion, pot de miel ajouté au formulaire /contact, `FormulaireDevis` affiche enfin le motif d'un refus (`erreur`, pas `error`).

## Reste à faire
- Corrections design de la vitrine : voir RECEPTION.md, « Ouvert côté design ». Configurateur et tunnel faits, recette 97/97 et parcours rejoués le 02/12.
- Décisions du fondateur : RECEPTION.md, section « Décisions ».
