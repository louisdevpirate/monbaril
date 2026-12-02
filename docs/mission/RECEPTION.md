# Dossier de réception — MVP MonBaril

Branche `mvp/commerce-local`, non déployée, non poussée. Rien n'a été envoyé, publié, payé ni migré sur la base réelle.

## Verdict
**Prêt pour l'ouverture locale, sous réserve de vos décisions ci-dessous.** Tout le parcours fonctionne et est prouvé en environnement sécurisé. Trois préalables bloquent encore l'encaissement réel : le médiateur de la consommation, la relecture juridique des CGV, et l'application de la migration et des variables en production.

## Ce qui est livré
| Capacité (§76) | État | Preuve |
|---|---|---|
| Identité premium conservée, 4 offres, grille officielle | livré | `preuves/vitrine`, contre-expertise design 7,7/10 |
| Page Entreprise, packs ×5/×10/×20/×50+ rendus du vrai modèle 3D | livré | `preuves/vitrine/01-pro-packs.jpg` |
| Configurateur 3D : rotation, zoom, tactile, 3 finitions, nuancier RAL, 3 bandes, import, pose en mm, contrôle ppp | livré, testé | `preuves/configurateur`, 25 tests |
| Repli sans WebGL, commande possible | livré, testé | `preuves/configurateur/7-sans-webgl.jpg` |
| Validation serveur des fichiers et configurations, configurations immuables | livré, testé | recette |
| Commande, paiement Stripe, prix recalculés au serveur, territoire vérifié avant paiement | livré, testé | recette + paiement réel en mode test |
| Dossier de fabrication PDF + ZIP, atelier sans compte | livré, testé | `preuves/dossier-fabrication-exemple.pdf` |
| Suivi client, modification selon l'état, bon à tirer, rétractation en ligne | livré, testé | recette, `preuves/e2e` |
| E-mails transactionnels (boîte d'envoi, reprises) | livré, testé (interceptés) | recette |
| SAV : 14 catégories, réponses vérifiées, escalade | livré, testé | recette |
| Devis : chiffrage automatique, proposition PDF, conversion en commande | livré, testé | recette |
| Gestion : exceptions, ventes, marges, prospects, export | livré, testé | `preuves/parcours/gestion-ordi.jpg` |
| Prospection : 33 prospects, messages, plan 10 ventes, 5 visuels | prêt à activer | `docs/commercial` |
| SEO/GEO, annuaires, Google Business, calendrier | prêt | `docs/visibilite` |
| Sécurité, reprise sur incident, sauvegarde/restauration | testé | 2 audits indépendants, recette |

## Tests (§79)
- **Recette automatique : 97 scénarios sur 97** sur le site compilé, PostgreSQL réel jetable, Stripe et Supabase simulés (`docs/mission/preuves/recette.md`). Couvre : les trois offres, tous les paliers, configuration valide/invalide, hors zone, paiement réussi/échoué/dupliqué/perdu/anormal, remboursements, dossier, SAV, modification, interruption serveur, base indisponible, sauvegarde/restauration, sécurité.
- **Paiement complet avec le vrai Stripe en mode test**, carte publiée 4242 (`preuves/stripe-test-succes.jpg`).
- **Parcours navigateur** ordinateur et mobile, du configurateur à la remise (`preuves/e2e`).
- **Deux audits de sécurité indépendants** : 32 + 10 défauts trouvés, tous corrigés et couverts par la recette. **Une contre-expertise design et accessibilité.**
- Non testé : iPhone réel, lecteur d'écran, envoi réel par Resend, webhook Stripe réel (simulé et signé), Vercel en production.

## Démonstration (10 minutes, sans rien installer de plus)
```
node tests/e2e/parcours.mjs            # parcours complet, captures dans docs/mission/preuves/e2e
node tests/outils/recette.mjs --garder # puis ouvrir http://127.0.0.1:3110
```

## Économie unitaire (hypothèses du Master Spec, non comptables)
| Vente | CA | Coûts directs | Marge brute | Frais carte | Cotisations | Marge contributive | par baril |
|---|---|---|---|---|---|---|---|
| Monochrome ×1 | 329 | 130 | 199 | 5,19 | 40,47 | 153 | 153 |
| Signature ×1 | 379 | 140 | 239 | 5,94 | 46,62 | 186 | 186 |
| Custom ×1 | 399 | 140 | 259 | 6,24 | 49,08 | 204 | 204 |
| Pack ×5 | 1 745 | 625 | 1 120 | 26,43 | 214,64 | 879 | 176 |
| Pack ×10 | 3 290 | 1 250 | 2 040 | 49,60 | 404,67 | 1 586 | 159 |
| Pack ×20 | 5 980 | 2 500 | 3 480 | 89,95 | 735,54 | 2 655 | 133 |

Le minimum de thermolaquage (70 €) pèse sur une pièce seule : regrouper les commandes unitaires par lot améliore la marge d'environ 15 €. Emballage, main-d'œuvre et acquisition ne sont pas comptés. Cotisations à 12,3 % (vente de marchandises) à confirmer avec votre statut.

**Coûts récurrents nouveaux : aucun.** Attention : Vercel « Hobby » interdit l'usage commercial ; le passage en Pro (environ 20 $/mois) est une dépense à décider.

## Ouvert côté design (contre-expertise, non traité)
L'agent chargé de la vitrine a été arrêté par un filtre de sécurité automatique avant ces corrections. Le tunnel d'achat et le configurateur sont, eux, corrigés.
- Pages vitrine : petits textes orange et gris sous le contraste AA ; « Mise en scène » à mentionner sur les intérieurs de l'accueil ; usages mobilier encore dans le blog ; /pro : champ quantité, focus, titre imprimé pâle, débordement de 17 px à 320 px.
- Navigation : lien d'évitement, double <main> sur l'accueil, focus à la fermeture du menu, liens de pied de page trop serrés.
- SEO : /login, /signup, /favorites, /profile indexables ; image d'accueil source de 4,4 Mo (123 Ko servis) ; doublon favicon/icône.

## Décisions qui vous reviennent
1. **Médiateur de la consommation** (obligatoire, bloquant) : adhérer, puis remplacer « [médiateur à compléter] » dans /terms et /mentions-legales.
2. **Relecture juridique** des CGV, de la confidentialité et des exceptions de rétractation.
3. **Tarif des Monochromes en lot** : à 5-9 unités, l'Entreprise coûte 349 € contre 329 € à l'unité. Les textes renvoient désormais à « écrivez-nous ».
4. **Contraste des boutons** (blanc sur orange, 2,9:1, sous la norme AA) : garder l'identité ou passer le texte en noir.
5. **Faits à confirmer** (`docs/mission/VERITE.md`) : thermolaqueur, teintes et finitions réelles, procédé et pose des visuels, zones mesurées sur un fût réel (600 mm de développé = hypothèse), délais, poids, origine des fûts, preuves des trois avis.
6. **Usage mobilier** (table, mange-debout) : aujourd'hui retiré des pages commerciales ; à valider si vous voulez le revendiquer.
7. **Retrait réservé à la Côte-d'Or** et livraison fermée : choix par défaut, réglables dans `src/lib/offre/territoire.ts`.
8. Images d'intérieurs de l'accueil : photos réelles à produire.

## Actions à autoriser pour le lancement, dans l'ordre
1. Vercel : poser `DATABASE_URL`, `DATABASE_CA`, `CRON_SECRET`, `GESTION_EMAIL`, `ATELIER_EMAIL`, `NEXT_PUBLIC_REVIEW_URL`, `COMMERCE_SECRET` (voir `.env.example`). Ne jamais donner `DATABASE_URL` à l'environnement Preview.
2. Supabase : exécuter `db/migrations/001_commerce.sql`, puis relire et exécuter `002_durcissement_existant.sql` (corrige une élévation de rôle possible et des fonctions de stock ouvertes à tous).
3. Stripe : ajouter les événements `checkout.session.async_payment_succeeded/failed`, `checkout.session.expired`, `payment_intent.payment_failed`, `charge.refunded`, `charge.dispute.created` au webhook existant.
4. Fusionner la branche, déployer, recetter en production avec la clé de test, puis `VENTE_OUVERTE=1` et clé réelle.
5. `node scripts/importer-prospects.mjs`, confier le lien « File de fabrication » à l'atelier.
6. Activer la prospection (`docs/commercial/plan-10-ventes.md`) et les inscriptions (`docs/visibilite`).

**Urgent, indépendamment du reste :** le site actuellement en ligne encaisse le prix envoyé par le navigateur. Tant que cette branche n'est pas déployée, suspendez le paiement en ligne.

## Plan des dix premières ventes
Détail : `docs/commercial/plan-10-ventes.md`. Un lot B2B de 5 (1 745 €) plus 5 ventes B2C sur 4 semaines. Prospects A : 90 BPM Brewing, Climb Up, MOB, CoworkInDijon, Honda Moto Dijon. Visuels prêts : `docs/commercial/demos`. Estimation prudente : 3 à 6 ventes en 4 semaines. C'est une hypothèse, pas une promesse.
