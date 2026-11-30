# Audit SEO technique — https://www.monbaril.fr (30/11/2026)

Mesures faites en direct (curl) sur la production, puis rapprochées du code de la branche `mvp/commerce-local`. Aucun code modifié : les correctifs sont des propositions.

## 0. Constat majeur : la production n'est pas le code

La branche locale a 8 commits d'avance sur `main` ; la production sert l'ancienne version. Conséquences vérifiées en ligne :

| Élément | En ligne aujourd'hui | Dans le code |
|---|---|---|
| `/images/og-default.jpg` | **404** (pourtant référencée en OG, Twitter et JSON-LD) | présent |
| robots.txt | `Disallow: /_next/` et `*.json`, pas de robots IA | corrigé |
| `/faq`, `/terms`, `/mentions-legales`, `/login`, `/cart` | titre générique « Barils d'exception, design upcyclé » | titres réécrits (au moins faq) |
| `/careers` | indexable, titre doublé « MonBaril™ \| MonBaril™ » | noindex, hors sitemap |
| sitemap.xml | `lastmod` = date du jour sur toutes les URL | dates stables |
| `/categories/monochromes` | 0 balise H1 dans le HTML | rendu serveur |
| `/llms.txt` | 5 articles, prix 400 € ; `/llms-full.txt` **404** | généré, 10 articles |
| Blog | 5 guides | 10 guides |

Le plan SEO du 15/10 décrit ces corrections comme faites ; elles ne profitent pas encore à Google/Bing. **Déployer est le correctif n°1** (mais voir §5 : prix).

## 1. Statut HTTP et redirections

| URL | Résultat |
|---|---|
| `/`, `/pro`, `/blog`, `/faq`, `/contact`, `/about`, `/categories/monochromes`, `/products/baril-monochrome` | 200, pas de redirection |
| `/configurateur`, `/custom`, `/signature` | **404** (routes inexistantes, aussi dans le dépôt) |
| URL inconnue | 404 correct (pas de soft 404) |
| `http://monbaril.fr` | 308 vers `https://monbaril.fr`, puis 301 vers `https://www.monbaril.fr/` : deux sauts |
| `http://www.monbaril.fr` | 308 vers `https://www…` : un saut |

Correctif Vercel (dashboard, pas de code) : faire pointer l'apex directement vers `https://www.monbaril.fr` en une seule redirection.

## 2. Robots, sitemap, canonicals, titres

- **Canonicals** : présents et auto-référencés sur toutes les pages testées (absolus en production). Bon. `src/app/layout.tsx:55` définit `canonical: "/"` par défaut : toute nouvelle page sans `alternates` risque d'hériter de la page d'accueil. Piège pour `/configurateur`, `/custom`, `/signature` : chacune doit déclarer son propre canonical.
- **Pages privées indexables** : `/login`, `/signup`, `/cart` répondent `index, follow` avec le titre de l'accueil. `robots.ts` bloque `/cart` mais un `Disallow` n'enlève pas une URL indexée et empêche de lire un `noindex`. Proposition : `robots: { index: false, follow: false }` dans les metadata de `(auth)/login`, `(auth)/signup`, `cart`, `profile`, `orders`, `favorites`, `success`, et retirer de `PRIVATE_PATHS` (`robots.ts`) `/cart` et `/success` tant qu'ils ne sont pas désindexés.
- **Titres** : `/terms`, `/mentions-legales`, `/login` portent le titre générique ; ajouter un `title` dans `terms/page.tsx` et `mentions-legales/page.tsx` (vérifier après déploiement).
- **Sitemap** (`src/app/sitemap.ts`) :
  - L.19-34 `STATIC_PAGES` : ni `/configurateur`, ni `/custom`, ni `/signature`. À ajouter **le jour où les routes renvoient 200** : `{ path: "/configurateur", modifiee: "<date de mise en ligne>", changeFrequency: "monthly", priority: 0.9 }`, idem `/custom` et `/signature` (0.8). Ne jamais lister une URL en 404.
  - L.70-80 : `lastModified` des catégories et produits = `created_at`, donc jamais mis à jour ; utiliser `updated_at` si la colonne existe.
  - `/login`, `/signup`, `/careers` absents : correct.
  - Exécuter `scripts/indexnow.mjs` après chaque déploiement.
- **robots.ts** : correct (`/_next/` non bloqué). `Google-Extended` et `Applebot-Extended` sont des jetons de contrôle d'entraînement, pas des robots d'exploration : les autoriser est un choix éditorial à confirmer par le fondateur.

## 3. Données structurées (JSON-LD)

Lu en direct : `Organization` + `FurnitureStore` sur toutes les pages, `Product` sur la fiche, `FAQPage` sur `/faq`, `Blog` + `BreadcrumbList` sur `/blog`. JSON valide.

- **`layout.tsx:231` `priceRange: "400 € - 500 €"`** : périmé avec la grille 329/379/399. Proposition : `"329 € - 399 €"`, à changer le jour exact du changement de prix.
- **`layout.tsx:216-220`** : le commentaire dit « Aucune adresse postale, une zone de service », or `address: POSTAL_ADDRESS` est bien dans le `FurnitureStore`. Corriger le commentaire, ou retirer l'adresse si la fiche Google est masquée (voir google-business.md) : balisage et fiche doivent dire la même chose.
- Pas d'`openingHoursSpecification` : volontaire tant que l'accueil est sur rendez-vous.
- **`layout.tsx:25-27` et `:241`** : le jeton Origin Trial WebMCP a expiré le 17/11/2026 (selon le commentaire du fichier). Supprimer la balise ou renouveler le jeton.
- `Product` en production : `price: "400.00"` (voir §5).
- Pas d'`AggregateRating` : correct tant qu'il n'y a pas d'avis tiers réels.

## 4. Poids des images

Mesures sur la production :

| Ressource | Poids brut | Livré par `next/image` |
|---|---|---|
| `/images/hero-salon.png` (`Header.tsx:67`, `priority`) | **4,58 Mo** | AVIF 3840 px : **483 Ko** ; 1920 px : 155 Ko |
| `/images/thermolaquage/*.png` (6 fichiers, 2,3 à 2,6 Mo, `Selection.tsx:17-35`) | 2,3-2,6 Mo chacun | AVIF 3840 px : 89 Ko (black-loft) |
| `/images/header-desk.png` | 2,3 Mo | **utilisée comme `og:image` de `/blog`** (`blog/page.tsx:32`) |
| `/images/pic.png` | 2,5 Mo | usage non trouvé dans `src` : orphelin probable |
| `/customizer/base/*.png` | 1,4 à 3,9 Mo | chargés par `lib/barrel/render.ts:32-60` (versions HD) |
| `public/videos/*.mp4` | jusqu'à 16,7 Mo | usage à vérifier |
| `public/models/baril-source.glb` | 1,1 Mo | non déployé (404) |

Les originaux restent accessibles tels quels (`/images/hero-salon.png` répond 200 en 4,58 Mo, `cache-control: max-age=0, must-revalidate`).

Correctifs proposés :
1. `blog/page.tsx:32` : remplacer `header-desk.png` par `/images/og-default.jpg` (227 Ko, 1200×630) avec dimensions et alt.
2. Hero (`Header.tsx:67-71`) : `sizes` est correct, mais fournir `hero-salon.webp` ou `.jpg` à 2400 px (≈ 250-350 Ko) et archiver le PNG hors de `public/`.
3. Teintes : convertir les 6 PNG en WebP/JPEG 1600 px. Supprimer `pic.png` s'il est inutilisé. Garder les PNG HD du configurateur uniquement pour le zoom.
4. `next.config.ts` : retirer 3840 de `deviceSizes` ; `minimumCacheTTL: 60` → 2 592 000 au moins.
5. `next.config.ts` : `headers()` avec `Cache-Control: public, max-age=31536000, immutable` pour `/images/*`, `/customizer/*`, `/models/*` (renommer le fichier à chaque changement).
6. Vérifier la cible de `optimize-images.sh` avant de le lancer. Ne pas charger de vidéo de plus de 3 Mo au premier rendu.
7. HTML : accueil 136 Ko, blog 111 Ko : acceptable, à surveiller.

## 5. Risques liés au changement de prix 400 → 329 €

`src/lib/offre/tarif.ts` (non commité) fait déjà autorité : 32 900 / 37 900 / 39 900 centimes. La production affiche 400 € (JSON-LD `Product`, fiche, `llms.txt`, guide « prix », probablement `products.price` en base).

À synchroniser le même jour, sinon Google lit des prix contradictoires :
1. JSON-LD `Product.offers.price` = prix visible = montant Stripe.
2. `layout.tsx:231` `priceRange`.
3. `llms.txt` / `llms-full.txt` : générés depuis le catalogue donc depuis Supabase `products.price` : mettre à jour la base, puis redéployer.
4. Guide `prix-baril-deco-fut-metallique-200-litres` : texte, tableaux, FAQ, « En bref » ; mettre à jour `dateModified` (le plan SEO notait « 400 € vérifié en production »).
5. FAQ, `/pro`, `/about`, meta descriptions : chercher `400` dans `src/`.
6. Packs Entreprise 349/329/299 € : aucun texte ne doit laisser 349 comme prix particulier.
7. Les extraits déjà indexés ou cités par des IA garderont l'ancien prix quelques semaines : faire changer le `lastmod` des pages concernées et lancer IndexNow.
8. Ne pas présenter 400 € comme prix barré : la spec §14 interdit les fausses réductions.
9. Régime fiscal : le code mentionne la franchise en base (art. 293 B CGI) ; ne pas écrire « TTC » dans le balisage ou les textes sans validation.

## 6. Règles de redirection

- Aucune URL indexée ne change aujourd'hui. Les trois nouvelles pages sont nouvelles (404 actuel) : aucune redirection à prévoir.
- Si un slug est renommé : `redirects()` dans `next.config.ts`, `permanent: true`, une seule étape, canonical et sitemap mis à jour le même jour, liens internes corrigés, pas de chaîne.
- Produit retiré définitivement : 410 ou 404 ; sinon 301 vers l'équivalent le plus proche, jamais vers l'accueil.
- Ne pas rediriger `/products/baril-monochrome` vers `/configurateur` : la fiche porte déjà les requêtes « baril thermolaqué ». Lier, pas rediriger.
- Après chaque lot : `curl -sI` sur 10 URL clés, inspection Search Console, IndexNow.

## 7. Nouvelles pages /configurateur, /custom, /signature

Avant publication : une page par intention (pas trois pages minces), texte rendu côté serveur (pas uniquement un canvas 3D), `title`/`description`/canonical propres, un seul H1, image OG réelle, image de repli de l'aperçu 3D, balisage `Product`/`Offer` aligné sur `tarif.ts` (Signature 379, Custom 399), ajout au sitemap, aux liens d'en-tête/pied de page et à `llms.txt`. Signature : ne présenter comme collection officielle que des designs approuvés (spec §11). Servir le `.glb` compressé (draco/meshopt) s'il dépasse 1 Mo.

## 8. Les 5 défauts les plus importants

1. Production non à jour : 8 commits SEO non déployés (og-default 404, robots, titres, noindex, llms).
2. Prix 400 € en ligne, 329/379/399 € dans le code : base, balisage, `priceRange`, guide, `llms.txt` à synchroniser.
3. Images lourdes dans `public/` (hero 4,6 Mo, teintes 2,5 Mo, OG du blog 2,3 Mo) et cache `max-age=0`.
4. Pages privées (`/login`, `/signup`, `/cart`) en `index, follow` avec titre générique ; titres dupliqués sur les pages légales.
5. `/configurateur`, `/custom`, `/signature` en 404, canonical par défaut `/` dans `layout.tsx:55`, balisage incohérent (commentaire/adresse, jeton WebMCP expiré, `priceRange`).
