# Plan SEO — monbaril.fr

Établi le 15 octobre 2026 à partir de la Search Console (propriété `https://www.monbaril.fr/`), du code et de recherches web. Les chiffres de la Search Console couvrent du 23/08 au 12/10/2026.

## 1. Point de départ

| Mesure | Valeur |
|---|---|
| Clics (7 semaines) | 4 |
| Impressions | 116 |
| Position moyenne | 25,2 |
| Pages indexées / non indexées | 8 / 13 |
| Cause principale | 11 pages « Détectée, actuellement non indexée » : Google les connaît (sitemap lu le 13/10) mais ne les a pas explorées |

Aucune erreur technique n'expliquait ce blocage : c'est un site de six semaines, sans lien entrant, avec peu de pages. L'enjeu est l'**autorité** et le **volume de contenu utile**, pas le balisage — déjà très soigné.

## 2. Réalisme de l'objectif « 100 clics par jour »

100 clics par jour, c'est environ 3 000 clics par mois. À 3 % de CTR, il faut 100 000 impressions mensuelles ; en tête de page 1, un peu plus de 10 000.

Nous n'avons **pas de volume de recherche chiffré** pour ce créneau : l'autocomplétion Google prouve que les requêtes existent, pas leur ampleur. La Search Console le dira dans 4 à 8 semaines, une fois les pages indexées. Jalons, à titre d'estimation prudente et non de promesse :

| Horizon | Jalon réaliste |
|---|---|
| M+1 | Les 22 pages du sitemap indexées ; premières impressions sur les guides |
| M+3 | 5 à 15 clics par jour si les guides entrent en page 1 et que 3 à 5 liens entrants de qualité sont obtenus |
| M+6 | 20 à 40 clics par jour |
| M+9 à 12 | 100 par jour possible, **seulement** si la demande existe et si l'autorité a suivi |

## 3. Ce qui a été fait dans le code (non commité)

**Défauts d'indexation corrigés**
- La page collection `/categories/monochromes` servait 8 mots et aucun titre à Google (chargée en JavaScript). Elle est désormais rendue côté serveur, avec texte éditorial, FAQ et balisage `CollectionPage`.
- La FAQ ne montait qu'une réponse sur douze dans le HTML alors que le balisage `FAQPage` les déclarait toutes : réécrite en `<details>` natifs, 16 questions.
- `/faq` et `/contact` reprenaient le titre de l'accueil ; `/about` parlait encore de « stockage ». Titres et descriptions réécrits.
- `/careers` passe en `noindex` et quitte le sitemap.
- `robots.txt` : `/_next/` n'est plus bloqué (Bing ne pouvait pas afficher les pages) ; robots d'assistants IA admis explicitement.
- Sitemap : les dates de modification ne changent plus à chaque régénération.
- Image de partage de 4,4 Mo remplacée par un JPEG 1200×630 de 227 Ko.
- Composants `MetaTags` et `StructuredData` supprimés : inutilisés, ils contenaient un faux numéro de téléphone.

**Pages et contenu**
- Titre de l'accueil : « Baril déco : fût métallique 200 L thermolaqué » (les mots que les gens tapent).
- Fiche produit : fiche technique, FAQ, guides liés (rendus côté serveur) ; balisage `Product` enrichi (fil d'Ariane, FAQ, politique de retour 14 jours) ; titre « Baril Monochrome : fût 200 L thermolaqué, RAL au choix ».
- Cinq nouveaux guides (1 400 à 1 600 mots chacun), datés du 15/10/2026 :
  - `baril-mange-debout-maison-restaurant`
  - `prix-baril-deco-fut-metallique-200-litres`
  - `peindre-fut-metallique-200-litres`
  - `baril-metal-exterieur-terrasse-jardin`
  - `baril-fut-tonneau-bidon-difference`
- Bloc « En bref » en tête d'article (repris dans le balisage) ; « À lire aussi » priorise la même rubrique.
- Pied de page : colonne « Guides » sur toutes les pages (premier lien vers le blog que verront les robots).

**Visibilité dans les assistants IA**
- `/llms.txt` et `/llms-full.txt` générés depuis le catalogue et les articles (plus de fichier statique à tenir à jour).
- `scripts/indexnow.mjs` : prévient Bing d'une publication (à lancer après déploiement).

## 4. À faire par toi (je ne peux pas ou ne dois pas le faire seul)

**Dès le déploiement**
1. Relire et déployer (rien n'est commité).
2. Search Console → Inspection d'URL → **Demander une indexation** pour, dans l'ordre : `/blog/prix-baril-deco-fut-metallique-200-litres`, `/blog/baril-mange-debout-maison-restaurant`, `/categories/monochromes`, `/products/baril-monochrome`, `/blog`, puis les autres guides (≈ 10 par jour maximum).
3. `node scripts/indexnow.mjs` après le déploiement.

**Fiches gratuites (deux heures en tout)**
4. **Google Business Profile** — atelier de Longvic. Fiche à adresse masquée si les clients ne viennent que sur rendez-vous. L'adresse doit être identique à celle du balisage et des mentions légales.
5. **Bing Webmaster Tools** (renseigner `BING_SITE_VERIFICATION` dans Vercel) et **Bing Places** : Bing alimente une partie de ChatGPT search et de Copilot.
6. **Apple Business Connect**.

**Photos et avis réels**
7. Demander aux clients Jérôme et Xavier (déjà cités sur le site) une photo en situation et, s'ils sont d'accord, un avis sur Google. Les avis tiers permettront plus tard le balisage `AggregateRating` sans risque.

## 5. Backlinks : pistes réelles

Ce qui est à éviter : achat de liens, réseaux de blogs, commentaires ou annuaires en masse, faux avis. Google sanctionne, et un site de six semaines n'a aucune marge.

| Piste | Pourquoi | Précaution |
|---|---|---|
| **Marques de France** (`marques-de-france.fr`) | Annuaire de marques made in France, 1 100+ marques. Critères : origine française, production au moins partielle en France, siège en France | La gratuité n'est pas confirmée : lire les conditions avant de déposer le dossier |
| **Google Business Profile, Bing Places, Apple Business Connect** | Citations locales de confiance, gratuites | Même nom, même adresse, même téléphone partout |
| **consoGlobe** — article « Baril recyclé, déco raffinée » (`consoglobe.com/baril-recycle-deco-raffinee-3769-cg`) | Page qui traite déjà du sujet : proposer notre guide comme ressource complémentaire | Message court, sans ton commercial |
| **Presse locale** (Le Bien Public, La Gazette France, France 3 Bourgogne) | Une entreprise de Longvic qui donne une seconde vie aux fûts est un sujet local ; La Gazette suit déjà les entreprises de Longvic | Un angle, un contact, des photos de l'atelier |
| **Trophées du Commerce / concours CCI Côte-d'Or** | Génère une page et souvent un lien depuis un site institutionnel | Vérifier l'éligibilité de la vente en ligne |
| **Fournisseur de poudre** | Une page « références » ou « réalisations » peut renvoyer vers un client | Seulement si la marque de poudre est bien celle utilisée |
| **Vos propres profils** (Instagram, Pinterest) | Déjà dans le `sameAs` ; y mettre le lien du site et publier les guides | Les liens y sont en `nofollow` : ils servent la notoriété, pas le classement |

Les envois (e-mails, formulaires) engagent ton nom : je prépare les messages, tu valides chaque envoi.

## 6. Carte des mots-clés

Requêtes issues de l'autocomplétion Google (`hl=fr`), regroupées par page cible.

| Page | Requêtes visées |
|---|---|
| Accueil | baril déco, baril décoratif, fût métallique déco |
| `/categories/monochromes`, fiche produit | baril thermolaqué, baril couleur RAL, fût 200 L peinture, baril déco personnalisable |
| `/pro` | baril personnalisé logo, baril entreprise, PLV baril |
| Guide mange-debout | baril mange-debout, baril bar, baril pour bar, baril table haute |
| Guide prix | prix baril déco, fût 200 l prix, baril métal prix, baril décoratif pas cher |
| Guide peinture | baril à peindre, fût 200 l peinture, peindre fût métallique |
| Guide extérieur | baril déco extérieur, baril terrasse |
| Guide vocabulaire | baril fût différence, bidon 200 litres, tonneau métal, baril de pétrole contenance |
| Guide dimensions (existant) | fût 200 l dimensions, diamètre fût métal 200 l, poids fût métal 200 l |
| Guide thermolaquage (existant) | thermolaquage définition, étapes thermolaquage |
| Guide RAL (existant) | couleur RAL, nuancier RAL, RAL 7016 |

## 7. Contenus suivants (par ordre de priorité)

1. **Fiches teinte** : « Baril noir mat », « Baril gris anthracite RAL 7016 », « Baril rouge », « Baril jaune »… une page par teinte phare, rédigée à la main (pas 213 pages minces).
2. **« Où trouver un fût 200 L d'occasion »** : à ne rédiger que si les premiers guides sont indexés, pour éviter de cannibaliser l'article sur les dimensions.
3. **Études de cas professionnelles** : à écrire avec de vrais clients (concession, bar), photos à l'appui.

Règle éditoriale : on ne présente que ce qui est en vente (le baril thermolaqué entier, l'offre pro avec logo). Ni table, ni plateau, ni découpe, ni accessoire.

## 8. Suivi hebdomadaire (Search Console)

- Indexation des pages : `search.google.com/search-console/index` — objectif : 0 page en « Détectée, non indexée » sous six semaines.
- Performances : requêtes avec impressions mais sans clic = titres à réécrire ; position 8 à 20 = pages à renforcer (liens internes, contenu).
- Sitemaps : une seule entrée, `sitemap.xml`.

## 9. Affirmations ajoutées à faire confirmer

Chaque phrase s'appuie sur ce que le site disait déjà, mais mérite un coup d'œil :
- Politique de retour **14 jours** dans le balisage produit (reprise de la FAQ et des CGV).
- **Aucune teinte facturée à part** (vérifié : le prix est unique dans le code de la fiche produit).
- Guide extérieur : les conseils de pose et d'entretien sont généraux ; confirme le type de poudre utilisé si tu veux être plus affirmatif sur la tenue aux UV et aux intempéries.
- Guide prix : le prix du baril MonBaril est bien **400 €** (vérifié en production). Le seul prix tiers cité, 207,60 € HT, est celui d'un fût *brut* reconditionné chez un revendeur industriel, relevé le 15/10/2026 ; les autres fourchettes sont qualitatives.
- Page `/contact` : « nous répondons personnellement » repris de la FAQ.
