# Fiche Google Business Profile — MonBaril (brouillon, rien n'est créé)

Préparé le 30/11/2026. Aucune création ni publication : le fondateur valide, puis crée la fiche lui-même.

## 1. Éligibilité (analyse honnête)

Règle Google (aide « service-area & hybrid businesses ») : l'adresse n'est affichée que si les clients sont reçus à cette adresse pendant des horaires annoncés. Sans lieu d'accueil, l'adresse doit être masquée et seule une zone de service apparaît. Une entreprise « de zone » est une entreprise qui se déplace ou livre chez le client.

Situation MonBaril (code `territoire.ts`) : retrait à l'atelier de Longvic **sur rendez-vous**, livraison locale **fermée** (`actif: false`).

| Option | Condition | Effet | Risque |
|---|---|---|---|
| A. Adresse masquée + zone de service | Cohérente seulement si MonBaril livre ou intervient chez le client. Aujourd'hui la livraison est fermée. | Zone Dijon Métropole affichée, pas d'épingle | Éligibilité contestable tant que la livraison n'existe pas |
| B. Adresse affichée (hybride/atelier) | Seulement si le fondateur reçoit réellement le public sur des créneaux fixes (ex. « retrait jeudi 14 h–18 h, sur rendez-vous ») | Épingle Maps visible, meilleur potentiel local | Suspension si on affiche l'adresse sans accueil réel |
| C. Attendre | Ouvrir d'abord la livraison locale ou fixer des créneaux de retrait | Aucun risque | Perte de temps |

Recommandation : **A ou B selon une seule question au fondateur** (voir §5). Jamais d'adresse fictive ni de boîte aux lettres. L'adresse publiée est 330 rue de la Via Agrippa, 21600 Longvic (à confirmer). Elle doit rester identique aux mentions légales, au JSON-LD (`layout.tsx`) et à Bing/Apple. Si l'option A est choisie, l'adresse reste publique sur le site (mentions légales) mais masquée sur Google : acceptable.

## 2. Fiche prête à coller

- **Nom** : MonBaril (nom exact, sans mot-clé ajouté : « MonBaril – baril déco Dijon » serait un bourrage de nom refusé par Google).
- **Catégorie principale** : Magasin de décoration d'intérieur (alternative à tester si refusée : Fabricant de meubles ; Atelier de peinture industrielle). Vérifier dans l'interface les intitulés exacts disponibles en français.
- **Catégories secondaires** : Artisan d'art ; Revêtement par poudre/Thermolaquage (si proposé) ; Magasin de cadeaux (à éviter si non pertinent).
- **Site web** : https://www.monbaril.fr (ajouter `?utm_source=google&utm_medium=gbp` pour mesurer).
- **Téléphone** : 07 70 59 36 04 (identique au site).
- **E-mail** : contact@monbaril.fr (non affiché par Google, usage interne).
- **Horaires** : non renseigner d'horaires d'ouverture si l'accueil est uniquement sur rendez-vous ; sinon renseigner les créneaux réels de retrait. À confirmer.
- **Zone de service (option A)** : Dijon, Longvic, Quetigny, Chenôve, Talant, Fontaine-lès-Dijon, Marsannay-la-Côte, Saint-Apollinaire, Chevigny-Saint-Sauveur (Google limite à 20 zones : ne mettre que les communes réellement desservies, dans `territoire.ts`).
- **Date d'ouverture** : 2024 (cohérent avec le JSON-LD `foundingDate`) — à confirmer.
- **Attributs** : « Sur rendez-vous » ; ne cocher aucun attribut non vérifié.

### Description (≤ 750 caractères — 517 ci-dessous)

> MonBaril transforme des fûts métalliques industriels de 200 litres en objets de décoration. Chaque fût est décapé, traité contre la rouille puis thermolaqué au four dans la teinte RAL de votre choix, dans notre atelier de Longvic, près de Dijon. Trois offres : Monochrome (329 €), Signature (379 €) et Custom (399 €, couleur, finition et visuels personnalisés avec aperçu 3D). Offre Entreprise dès 5 unités pour les commerces, bars, concessions et agences. Fabriqué à la commande. Retrait à l'atelier sur rendez-vous.

(Ne pas citer de délai. Ne pas écrire « livraison » tant qu'elle est fermée. Aucun usage mobilier/alimentaire revendiqué : « objet de décoration ».)

### Produits (onglet Produits)

| Produit | Prix | Texte court | Lien |
|---|---|---|---|
| Baril Monochrome | 329 € | Fût 200 L thermolaqué dans la teinte RAL de votre choix. Pièce de décoration, fabriquée à la commande. | /products/baril-monochrome |
| Baril Signature | 379 € | Collection artistique originale MonBaril, fût 200 L thermolaqué. | /signature (route à créer) |
| Baril Custom | 399 € | Couleur, finition et visuels personnalisés, aperçu 3D avant commande. | /custom ou /configurateur (à créer) |

Ne publier Signature/Custom que lorsque les pages existent (404 aujourd'hui) et que les prix sont à jour sur le site.

### Questions / réponses (à poster par le fondateur depuis un compte distinct, puis répondre)

1. **Peut-on personnaliser la couleur ?** Oui, parmi les teintes RAL disponibles et les finitions compatibles (mat, brillant, grainé).
2. **Où se fait le retrait ?** À l'atelier de Longvic, sur rendez-vous convenu par e-mail une fois le baril prêt.
3. **Quelle est la taille d'un baril ?** Environ 590 mm de diamètre pour 910 mm de hauteur, environ 20 kg.
4. **Proposez-vous des tarifs pour les professionnels ?** Oui, dès 5 unités : 349 € l'unité (5 à 9), 329 € (10 à 19), 299 € (20 à 49), devis au-delà.
5. **Peut-on mettre un logo ?** Oui pour les professionnels et l'offre Custom, selon les zones compatibles ; la faisabilité est confirmée avant commande.

### 3 posts (Google, type « Nouveauté/Offre » sans promotion fictive)

1. **Nouveauté** (visuel : rendu 3D, mention « rendu 3D ») — « Les trois offres MonBaril : Monochrome 329 €, Signature 379 €, Custom 399 €. Choisissez votre teinte RAL, découvrez l'aperçu 3D sur monbaril.fr. » Bouton : En savoir plus.
2. **Atelier** (visuel : photo réelle de l'atelier, fondateur à fournir) — « Décapage, traitement antirouille, poudre, cuisson : chaque fût est thermolaqué à Longvic. » Bouton : En savoir plus → /blog/thermolaquage-definition-etapes-avantages.
3. **Pros** (visuel : rendu 3D du pack ×5, mention « rendu 3D ») — « Bars, concessions, agences : une pièce aux couleurs de votre charte dès 5 unités, 349 € l'unité. » Bouton : Appeler / Demander un devis → /pro.

## 3. Photos à fournir (réelles, pas de rendu 3D comme photo de lieu)

Logo (public/images/logo), couverture, 6 à 10 photos de l'atelier et des barils réels, une photo de l'extérieur du lieu si l'adresse est affichée. Les rendus 3D vont dans la galerie produit uniquement, légendés.

## 4. Après création

Vérification (courrier/appel/vidéo), renseigner le lien d'avis (voir avis-clients.md), importer vers Bing Places, créer Apple Business Connect avec les mêmes NAP. Mettre à jour `layout.tsx` (voir audit-seo.md) pour que le balisage dise la même chose que la fiche.

## 5. À confirmer par le fondateur

1. Reçoit-il du public à l'atelier à des horaires fixes (option B) ou seulement sur rendez-vous individuel (option A) ?
2. La livraison locale ouvrira-t-elle, et à quelles communes ?
3. L'adresse 330 rue de la Via Agrippa, 21600 Longvic est-elle bien celle de l'atelier, publiquement affichable ?
4. Téléphone 07 70 59 36 04 à publier ? Horaires ou « sur rendez-vous » ?
5. Statut artisan (CMA) ou non — influence les catégories et mentions.
6. Origine des fûts (non documentée sur le site, exigée par certains annuaires).
7. Signature/Custom : mise en ligne et prix 379/399 € effectifs avant mention publique.
