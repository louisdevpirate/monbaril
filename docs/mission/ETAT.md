# État de mission — 02/12/2026

Lire `docs/mission/RECEPTION.md` : il fait foi.

## Reprise
- Recette : `node tests/outils/recette.mjs` (100 scénarios), `node tests/e2e/parcours.mjs`, `npx vitest run`.
- Tant que la recette compile dans `.next-test`, aucun autre `next build` en parallèle.
- Fichiers du fondateur hors suivi, à ne pas commiter : `src/app/(pages)/blog/page.tsx`, `src/lib/seo/agent-markdown.ts`, `public/images/logo/`, `AGENTS.md`.

## Formulaires publics — anti-spam (08/12)
- Spam reçu le 07/12 par /contact en production (domaine jetable, lien vers un faux « catalogue »). En production (`main`), /api/contact insérait nom et message sans échappement dans le mail HTML.
- Correctif production : PR louisdevpirate/monbaril#5, fusionnée et déployée le 08/12. Échappement, listes fermées, pot de miel, délai de 3 s, liens neutralisés et mail marqué [À VÉRIFIER], limite par IP et par adresse.
- Ici : `src/lib/commerce/antispam.ts` (testé par `tests/unit/antispam.test.ts`). Nom et société avec lien refusés (422), robots écartés sans le savoir (DEV-0000 / SAV-0000), liens désamorcés dans les mails de gestion, pot de miel ajouté au formulaire /contact, `FormulaireDevis` affiche enfin le motif d'un refus (`erreur`, pas `error`).

## Formulaire Entreprise en deux étapes (09/12)
- Étape 1 : quantité, email, téléphone facultatif. La demande est enregistrée et la proposition part aussitôt ; la gestion reçoit « [PRO] N barils — email », marqué « le détail suivra ».
- Étape 2 (facultative) : `POST /api/pro/[id]?j=<jeton devis>` → `completerDevis`. Un champ vide n'efface rien ; refus après 24 h ou si le devis est traité ; la gestion reçoit « [PRO] DEV-… complétée » une seule fois.
- `commerce.devis` : `entreprise`, `nom`, `secteur` deviennent facultatifs (ligne `alter table` ajoutée à `001_commerce.sql`, rejouable). **À appliquer sur la base réelle par le fondateur avant de déployer cette branche.**
- Ajouts : activité « Club · Association », usage « Mobilier : table haute, mange-debout », échéance en liste fermée, « Contraintes » fusionné dans « Parlez-nous du projet ».

## Reste à faire
- Corrections design de la vitrine : voir RECEPTION.md, « Ouvert côté design ». Configurateur et tunnel faits, recette 97/97 et parcours rejoués le 02/12.
- Décisions du fondateur : RECEPTION.md, section « Décisions ».
