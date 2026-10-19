/**
 * Texte éditorial des pages collection.
 *
 * Le titre et la description saisis en admin tiennent en une ligne : c'est
 * suffisant pour une carte, pas pour qu'un moteur comprenne ce que la page
 * propose. Ce texte est rendu côté serveur sous la grille.
 *
 * Chaque affirmation reprend un fait déjà publié ailleurs sur le site (FAQ,
 * fiche produit, articles du blog) — rien n'est inventé ici. Les marques en
 * ligne **gras** et [libellé](/lien) sont celles des articles du blog.
 */
export interface CollectionEditorial {
  /** <title> de la page, sans la marque que le gabarit ajoute. */
  titreSeo: string;
  /** Meta description, 160 caractères au plus. */
  descriptionSeo: string;
  titre: string;
  intro: string;
  sections: { titre: string; paragraphes: string[] }[];
  faq: { question: string; reponse: string }[];
}

const EDITORIAL: Record<string, CollectionEditorial> = {
  monochromes: {
    titreSeo: "Les Monochromes : baril 200 L thermolaqué RAL",
    descriptionSeo:
      "Le fût métallique 200 L décapé et thermolaqué au four dans la teinte RAL de votre choix : 213 teintes, mat, brillant ou grainé. Fabriqué à Longvic (21).",
    titre: "Le fût 200 L, dans la teinte que vous choisissez",
    intro:
      "Un Monochrome, c'est le fût industriel dans sa forme la plus nue : un cylindre de 59 cm de diamètre et de 91 cm de haut, décapé jusqu'à l'acier puis recouvert d'une seule couleur uniforme. Pas de motif, pas de logo : la silhouette et la teinte font tout le travail.",
    sections: [
      {
        titre: "De la tôle brute à la pièce finie",
        paragraphes: [
          "Chaque fût est décapé, traité contre la rouille puis **thermolaqué au four** dans notre atelier de Longvic, près de Dijon. La peinture poudre est projetée par voie électrostatique, puis cuite : elle forme une couche dure et régulière, bien plus résistante qu'une peinture appliquée à froid. Le détail des cinq étapes est dans notre article sur [le thermolaquage](/blog/thermolaquage-definition-etapes-avantages).",
        ],
      },
      {
        titre: "Votre teinte, parmi 213 RAL",
        paragraphes: [
          "Le nuancier RAL Classic est disponible en entier, en finition mate, brillante ou grainée. Sur la fiche produit, le configurateur affiche un aperçu de chaque teinte ; l'aperçu reste une approximation, c'est le code RAL qui sert à la fabrication. Pour hésiter moins longtemps, lisez notre guide pour [choisir une couleur RAL](/blog/choisir-couleur-ral).",
        ],
      },
      {
        titre: "Ce qu'on en fait",
        paragraphes: [
          "Table d'appoint haute, console d'entrée, bar de cuisine, sellette pour une grande plante : nous avons réuni [huit idées d'aménagement avec un fût métallique](/blog/deco-industrielle-idees-baril-metallique). Pour un bar, un restaurant ou un showroom, [la version personnalisée avec votre logo](/pro) est étudiée sur devis.",
        ],
      },
      {
        titre: "Fabrication et livraison",
        paragraphes: [
          "Chaque baril est fabriqué à la commande : comptez **7 à 10 jours ouvrés** avant expédition ou retrait. Le retrait à l'atelier de Longvic est gratuit, sur rendez-vous. La livraison en France métropolitaine et à Monaco demande 9 à 14 jours ouvrés, fabrication comprise : un fût de 200 L voyage sur palette. Les cotes exactes sont détaillées dans notre fiche sur [les dimensions et le poids d'un fût 200 litres](/blog/fut-metallique-200-litres-dimensions-poids).",
        ],
      },
    ],
    faq: [
      {
        question: "Quelles sont les dimensions d'un baril Monochrome ?",
        reponse:
          "Les fûts mesurent 590 mm de diamètre pour 910 mm de hauteur, avec une tôle d'acier de 1 mm d'épaisseur et un poids d'environ 20 kg.",
      },
      {
        question: "Combien de couleurs sont disponibles ?",
        reponse:
          "L'ensemble du nuancier RAL Classic, soit 213 teintes, en finition mate, brillante ou grainée. Le code RAL choisi est celui qui sert à la fabrication.",
      },
      {
        question: "Un baril thermolaqué peut-il rester en extérieur ?",
        reponse:
          "Le thermolaquage est réputé pour sa résistance aux intempéries. Nous recommandons toutefois d'éviter une exposition prolongée à des conditions extrêmes (gel intense, embruns salins). Pour un usage extérieur régulier, contactez-nous avant commande.",
      },
      {
        question: "Quel est le délai pour recevoir mon baril ?",
        reponse:
          "Comptez 7 à 10 jours ouvrés de fabrication. Le retrait à l'atelier de Longvic se fait ensuite sur rendez-vous ; la livraison à domicile en France métropolitaine et à Monaco demande 9 à 14 jours ouvrés au total.",
      },
    ],
  },
};

export function editorialFor(slug: string): CollectionEditorial | undefined {
  return EDITORIAL[slug];
}
