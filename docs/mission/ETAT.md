# État de mission — 30/11/2026 (interrompue : limite d'usage)

MVP NON PRÊT. Rien n'a encore été exécuté ni testé dans le noyau commerce : il est seulement écrit et typé. Aucun déploiement, aucune migration, aucun envoi.

## Matrice
| Capacité | État |
|---|---|
| Grille tarifaire, zones, territoire, contrôle de configuration (`src/lib/offre`) | écrit, typé, non testé |
| Schéma `db/migrations/001_commerce.sql` | écrit, jamais exécuté |
| Commandes, paiement, webhook idempotent, modifications, BAT (`src/lib/commerce`) | écrit, typé, non testé |
| E-mails (boîte d'envoi), SAV, devis, PDF (dossier, facture, proposition), ZIP, tâche quotidienne | écrit, typé, non testé |
| Routes `/api/*` (commandes, aide, atelier, gestion, pro, cron) | écrites, non testées |
| Pages panier, commande, success, suivi | écrites, jamais ouvertes dans un navigateur |
| Pages `/aide`, `/aide/[id]`, `/atelier`, `/atelier/[id]`, `/admin/ventes` | ABSENTES (dossiers vides) ; leurs API existent |
| Configurateur 3D, fiche produit | en cours par un agent (`src/components/configurateur`), interrompu : à vérifier |
| Page Entreprise, packs, catalogue, textes | en cours par un agent (`public/images/pro`, `offres`), interrompu : à vérifier |
| Prospection | livrée : `docs/commercial` (33 prospects, 16 vérifiés sur site officiel) |
| Visibilité | livrée : `docs/visibilite` |
| Tests, contre-expertise, sécurité, dossier de réception | à faire |

## Reprise, dans l'ordre
1. `npx tsc --noEmit` : corriger `favorites/page.tsx`, `sections/BestsellersBis.tsx`, `ProductPageClient.tsx` (nouvelle forme de `addToCart`).
2. Reprendre/contrôler configurateur et vitrine (contrats dans l'historique ; API : `/api/fichiers`, `/api/configurations`).
3. Écrire `/aide`, `/atelier`, `/admin/ventes`.
4. Postgres local (`initdb`, `psql` installés) + faux Supabase Auth + Stripe simulé ; tests vitest et Playwright de tout le §79.
5. Contre-expertise indépendante (sécurité, QA, design), corrections, `npm run build`.
6. Importer `prospects.csv`, dossier de réception.

## Défauts confirmés dans la version d'origine
- Le prix encaissé venait du navigateur (tunnel retiré sur cette branche, TOUJOURS EN PRODUCTION).
- Facture téléchargeable sans connexion avec un numéro de commande (corrigé ici).
- Livraison nationale 49 € et prix 400 € en ligne ; page pro annonçant une TVA récupérable alors que l'entreprise est en franchise.
- `/api/admin/orders/status` lit des colonnes qui semblent ne pas exister : e-mails de statut probablement jamais partis.
- Le script SQL historique laisse un utilisateur modifier son propre profil, rôle compris : à vérifier en base.
- `CRON_SECRET` absent de Vercel : la tâche d'avis échoue.

## Décisions du fondateur
1. Sécuriser ou fermer le paiement en ligne actuel avant déploiement.
2. Zones imprimables (relevées sur le modèle 3D) : confirmer au mètre. Largeur 600 mm = hypothèse.
3. Teintes RAL et finitions réellement fournies par le thermolaqueur.
4. Retrait limité au département 21 (choix par défaut) ; livraison locale fermée faute de tarif.
5. Thermolaquage interne ou prestataire : le site affirme « dans notre atelier », le spec parle d'un prestataire.
6. Médiateur de la consommation, validation juridique des CGV, preuves des trois avis clients.
7. Variables à poser : `DATABASE_URL`, `CRON_SECRET`, `GESTION_EMAIL`, `ATELIER_EMAIL`, `NEXT_PUBLIC_REVIEW_URL`, `COMMERCE_SECRET`, puis `VENTE_OUVERTE=1`.
