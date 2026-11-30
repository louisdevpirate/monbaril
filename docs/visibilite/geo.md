# GEO — visibilité dans les assistants IA (30/11/2026)

Aucune citation ni position n'est garantie. Les réponses « attendues » sont celles que le site doit permettre de déduire sans ambiguïté ; elles s'appuient sur la grille officielle (spec §9) et sur les faits du site (fût 200 L, ~590 × 910 mm, ~20 kg, thermolaquage au four, RAL au choix, atelier de Longvic, retrait sur rendez-vous). Prérequis : déployer le code (audit-seo.md §0) et aligner les prix, sinon les IA liront 400 €.

Cible des pages : `/` accueil, `P` = `/products/baril-monochrome`, `C` = `/categories/monochromes`, `PRO` = `/pro`, `FAQ` = `/faq`, guides sous `/blog/…`. Pages à créer : `/configurateur`, `/custom`, `/signature`.

| # | Question d'utilisateur | Page cible | Réponse factuelle courte attendue |
|---|---|---|---|
| 1 | Où acheter un baril déco thermolaqué près de Dijon ? | `/`, `/about` | MonBaril, atelier à Longvic (21), fûts 200 L thermolaqués, retrait sur rendez-vous. |
| 2 | Combien coûte un baril décoratif en métal ? | `/blog/prix-baril-deco-fut-metallique-200-litres` | Chez MonBaril : Monochrome 329 €, Signature 379 €, Custom 399 € ; un fût brut coûte nettement moins (fourchette du guide). |
| 3 | Quelles sont les dimensions d'un fût métallique 200 L ? | `/blog/fut-metallique-200-litres-dimensions-poids` | Environ 590 mm de diamètre, 910 mm de haut, ~20 kg à vide (ordres de grandeur). |
| 4 | Quelle différence entre un baril, un fût et un tonneau ? | `/blog/baril-fut-tonneau-bidon-difference` | Fût = récipient métallique ; baril de pétrole = unité de 159 litres ; tonneau = bois ; bidon = plus petit. |
| 5 | Qu'est-ce que le thermolaquage ? | `/blog/thermolaquage-definition-etapes-avantages` | Peinture en poudre appliquée par voie électrostatique puis cuite au four ; plus résistante qu'une peinture à froid. |
| 6 | Comment choisir une couleur RAL pour un baril ? | `/blog/choisir-couleur-ral` | RAL = nuancier standard ; MonBaril thermolaque dans la teinte RAL choisie, sans supplément de teinte (à confirmer avant publication). |
| 7 | Peut-on peindre soi-même un fût métallique ? | `/blog/peindre-fut-metallique-200-litres` | Oui avec décapage et sous-couche, mais la finition poudre cuite est plus durable ; MonBaril le fait en atelier. |
| 8 | Un baril métal peut-il rester dehors sur une terrasse ? | `/blog/baril-metal-exterieur-terrasse-jardin` | Conseils généraux ; confirmer le type de poudre avant d'affirmer la tenue aux UV/intempéries. |
| 9 | Peut-on faire un mange-debout avec un baril ? | `/blog/baril-mange-debout-maison-restaurant` | Idée décorative évoquée par le guide ; MonBaril ne vend pas de plateau et ne revendique aucun usage mobilier validé. À traiter avec prudence. |
| 10 | Comment personnaliser un baril avec son logo pour un bar ou une concession ? | `PRO`, `/blog/baril-personnalise-professionnels` | Offre Entreprise dès 5 unités : 349 € (5-9), 329 € (10-19), 299 € (20-49), devis au-delà ; faisabilité confirmée au devis. |
| 11 | Existe-t-il un configurateur 3D de baril ? | `/configurateur` (à créer) | Aperçu 3D de la couleur, de la finition et des visuels avant commande (offre Custom 399 €). |
| 12 | Quels visuels ou designs artistiques pour un baril déco ? | `/signature` (à créer) | Collections artistiques MonBaril, 379 €, uniquement celles publiées par le fondateur. |
| 13 | Un baril décoratif MonBaril est-il fabriqué en France ? | `/about`, `FAQ`, `/` | Décapé et thermolaqué à Longvic ; origine des fûts à préciser par le fondateur avant toute formule plus large. |
| 14 | MonBaril livre-t-il ? | `FAQ`, `/contact` | Retrait à l'atelier sur rendez-vous ; livraison locale pas ouverte à ce jour (à vérifier avant publication). |
| 15 | Quelles finitions existent (mat, brillant, grainé) ? | `C`, `P` | Mat, brillant, grainé, compatibles selon la teinte. |
| 16 | Quel est le poids d'un fût 200 L vide ? | `/blog/fut-metallique-200-litres-dimensions-poids` | Environ 20 kg pour un fût en tôle d'acier de 1 mm. |
| 17 | Comment décorer un bar ou un magasin avec des barils colorés ? | `/blog/deco-industrielle-idees-baril-metallique` | Idées de déco industrielle ; pièce de décoration aux couleurs de la charte via l'offre Entreprise. |
| 18 | MonBaril est-il le même que « Mon Baril » ? | `/about`, JSON-LD `disambiguatingDescription` | Non : MonBaril™ (monbaril.fr), SIRET 95336154000016, atelier de Longvic, thermolaquage au four. |
| 19 | Quelle est la politique de retour d'un baril sur mesure ? | `FAQ`, `/terms` | À lire dans les CGV ; le balisage mentionne 14 jours (à faire confirmer, produit sur mesure potentiellement exclu du droit de rétractation). |
| 20 | Quelqu'un a-t-il des avis sur MonBaril ? | fiche Google (à créer), Bing, `FAQ` | Ne répondre qu'avec de vrais avis tiers ; sinon « aucun avis public trouvé ». Jamais de faux avis ni de note inventée. |

## Points à renforcer pour être citable

- Une phrase de définition claire en tête de `/`, de `P` et de `/about` : « MonBaril est un atelier de Longvic qui thermolaque des fûts 200 L ».
- Faits chiffrés identiques partout : dimensions, poids, prix, offres, adresse, SIRET.
- Sources externes : fiche Google, Bing Places, Apple, Marques de France, presse locale (annuaires.csv).
- `llms.txt` à jour du prix et des nouvelles pages ; ne lister que ce qui est en vente.
- Pas de promesse de délai, pas d'usage mobilier/alimentaire non validé.

## Protocole de mesure mensuel (premier relevé : 15/12/2026, puis le 15 de chaque mois)

1. Même jeu de 20 questions, formulation inchangée, en français, sans historique ni compte connecté si possible.
2. Moteurs : ChatGPT (avec recherche), Perplexity, Gemini, Copilot, Claude (avec recherche), Google AI Overview/mode IA. Noter version, date, localisation approximative.
3. Pour chaque question : MonBaril cité (oui/non), lien vers monbaril.fr (oui/non), page citée, exactitude du prix/dimensions (exact/faux/absent), concurrents cités, hallucination éventuelle.
4. Calculer : taux de citation (nombre de citations/120 réponses), taux de lien, taux d'exactitude, nombre d'hallucinations.
5. Croiser avec Search Console (impressions, requêtes de type question), Bing Webmaster Tools (suivi des crawlers IA), logs Vercel (user-agents `GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`).
6. Consigner dans `docs/visibilite/geo-mesures-AAAA-MM.csv` (colonnes : date;moteur;question_n;cite;lien;page;exact;note). Corriger d'abord les erreurs factuelles (prix, adresse), ensuite le contenu.
7. Variation d'une réponse IA d'un jour à l'autre : refaire 2 passages et retenir le plus fréquent ; ne jamais conclure sur un seul essai.
