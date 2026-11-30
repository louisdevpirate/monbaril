# MonBaril — instructions permanentes

- Mandat : `docs/MONBARIL_MASTER_SPEC.md`. État et reprise : `docs/mission/ETAT.md` (à lire en premier, à tenir à jour).
- Prix, zones, configuration, territoire : `src/lib/offre` est la seule source. Ne jamais lire un prix du navigateur ni de la table `products`.
- Commandes, paiement, SAV, devis : `src/lib/commerce` (schéma Postgres `commerce`, `DATABASE_URL`).
- Branche de travail : `mvp/commerce-local`. Travail non commité du fondateur, à ne pas toucher : `src/app/(pages)/blog/page.tsx`, `src/lib/seo/agent-markdown.ts`, `public/images/logo/`.
- `.env.local` pointe sur la base Supabase réelle : aucun test n'y écrit. Tests : Postgres local + Stripe simulé (`STRIPE_BOUCHON_PORT`) ou clé `sk_test_`.
- Réservé au fondateur : dépense, tarif, collection Signature, paiement réel (`VENTE_OUVERTE=1`), campagne, inscription, déploiement, migration de la base réelle.
