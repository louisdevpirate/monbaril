# Vérité commerciale — à confirmer par le fondateur

Chaque ligne est une affirmation encore publiée, ou volontairement retirée, qu'aucun document du dépôt ne prouve. Mise à jour : 30/11/2026.

## Bloquant avant l'ouverture des ventes

| Sujet | Où | Ce qu'il faut |
|---|---|---|
| Médiateur de la consommation | `/terms` art. 11, `/mentions-legales` : « [médiateur à compléter] » visible | Adhérer, remplacer les deux mentions |
| CGV dans leur ensemble | `/terms` | Relecture par un juriste : exception L.221-28 3° (Custom), 14 jours conservés pour le Monochrome, 30 jours de mise à disposition (L.216-1), encadré des garanties (D.211-2) |
| Politique de confidentialité | `/privacy` | Confirmer durées (3 ans devis/aide, fichiers de commande, liste d'attente), régions Supabase et Resend, sous-traitants de fabrication |
| Avis de Xavier, Jérôme, Céline | Accueil, `Testimonials.tsx` | Conserver pour chacun la preuve (message d'origine, date, commande) et l'accord de publication, y compris des photos. Sans preuve : retirer (art. L.121-4). Ils parlent de livraison et, pour Céline, d'usage en table : une phrase de contexte les précède |

## Produit

| Affirmation | Où | À confirmer |
|---|---|---|
| 910 × 590 mm, tôle 1 mm, environ 20 kg | Partout (`lib/offre/produit`) | Mesurer et peser un fût fini |
| Trois bandes de 600 × 240 / 210 / 225 mm | `/custom`, `/pro`, configurateur | Largeur 600 mm = hypothèse. Mesurer avant la première pose |
| Nuancier RAL Classic, 213 teintes | Accueil, `/about`, guides | Liste réellement fournie par le thermolaqueur ; retirer les autres via `RAL_INDISPONIBLES` |
| Brillant, mat, grainé | Partout | Disponibles dans toutes les teintes ? |
| Fût décapé et traité antirouille | Accueil, FAQ, guides | Étapes réelles, par qui |
| « Une seconde vie », fût ayant déjà servi | Accueil, `/about`, CGV art. 2 | Provenance réelle : fûts réemployés ou neufs ? Contenu d'origine ? |
| Visuels « appliqués » | `/custom`, `/pro`, CGV | Procédé (adhésif, impression directe), tenue, dos et dessus exclus ? |
| Thermolaquage au four | Partout, sans lieu | Interne ou prestataire. Toute mention « dans notre atelier » est retirée |
| Extérieur, charge, table, mange-debout, contact alimentaire | Retirés des pages commerciales, atténués dans les guides | Essais à faire avant toute revendication |
| Comparatif peinture / thermolaquage | Accueil | Fiche technique de la poudre |

## Commerce

| Affirmation | Où | À confirmer |
|---|---|---|
| 7 à 10 jours ouvrés, « indicatif » | Partout | Délai réel avec le prestataire |
| Retrait au 330 rue de la Via Agrippa, « Atelier MonBaril » | Partout | L'adresse reçoit-elle du public ? Le mot « atelier » est-il exact ? |
| Vente limitée au département 21 | Partout | Choix par défaut, plus large que Dijon et son agglomération (§8) |
| Pose des visuels comprise dans les prix Entreprise | `/pro`, « Compris » et note sous les packs | Déduit de `avantagePack()` ; à valider, coûts compris |
| Un lot = une teinte, une finition, les mêmes visuels | `/pro` | Règle proposée (§13) |
| Bon à tirer avant fabrication Entreprise | `/pro` | Engagement à tenir pour chaque lot |
| Modalités de règlement Entreprise | `/pro` : renvoyées à la proposition | Acompte, virement, échéance : anciennes mentions retirées, non prouvées |
| Franchise de TVA, art. 293 B | Partout | Toujours en vigueur, seuils compris (un lot de 50 compte) |
| Le baril « voyage debout ou couché, calé » | `/categories`, `/custom`, `/signature` | Conseil de transport à valider |
| Signature à 379 €, collection en préparation | `/categories`, `/signature`, accueil | Prix d'ouverture ; aucun modèle publié |
| Les fichiers acceptés : PNG, JPEG, WebP, 4 Mo | `/custom` | Suit `lib/commerce/fichiers.ts` |

## Retiré faute de preuve

« 98 % de clients satisfaits », « réponse sous 24 h », « devis sous 48 h », « délai ferme », « fabriqué en France / à Dijon / 100 % », « à la main », « cinquante ans », « résistant aux chocs, rayures et UV », « TVA récupérable », « numéro de TVA intracommunautaire », livraison France et Monaco, palette, PayPal, « teinte à l'identique », « même bain de poudre », « ni impression d'autocollants », prix 400 €.

## Restent chez le fondateur

- `src/lib/seo/agent-markdown.ts` et `src/app/(pages)/blog/page.tsx` : travail non commité, non relu ici. Y vérifier prix, livraison et « notre atelier ».
- Base Supabase : `products.price` (400 €) et les descriptions de collection ne sont pas modifiées ; l'affichage passe par `lib/catalog/prix.ts`.
- Images de `public/images` (salon, loft, concession) : photos ou images générées ? Le préciser si ce ne sont pas des photos (§18). Plusieurs montrent des objets posés sur le baril, ou un usage en terrasse.
- Les noms des démonstrations (« Garage », « Comptoir », « La salle », « Scène ») sont génériques ; vérifier qu'aucun n'est une enseigne locale avant impression.
