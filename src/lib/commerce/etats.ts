/** Cycle de vie d'une commande. Module pur : lu aussi par les interfaces. */
export const ETATS = [
  "attente_paiement",
  "payee",
  "informations_manquantes",
  "attente_validation_graphique",
  "prete_fabrication",
  "en_fabrication",
  "controle_qualite",
  "prete_remise",
  "remise",
  "cloturee",
  "incident",
  "annulee",
] as const;
export type Etat = (typeof ETATS)[number];

export const ETAT_LABEL: Record<Etat, string> = {
  attente_paiement: "En attente de paiement",
  payee: "Payée",
  informations_manquantes: "Informations manquantes",
  attente_validation_graphique: "En attente de validation graphique",
  prete_fabrication: "Prête pour fabrication",
  en_fabrication: "En fabrication",
  controle_qualite: "Contrôle qualité",
  prete_remise: "Prête pour remise",
  remise: "Remise au client",
  cloturee: "Clôturée",
  incident: "Incident",
  annulee: "Annulée",
};

export type Acteur = "client" | "systeme" | "stripe" | "atelier" | "gestion";

/** Transitions permises et qui peut les déclencher. Tout le reste est refusé. */
const T: Partial<Record<Etat, Partial<Record<Etat, Acteur[]>>>> = {
  attente_paiement: {
    payee: ["stripe"],
    annulee: ["stripe", "systeme", "gestion"],
    incident: ["stripe", "gestion"],
  },
  payee: {
    prete_fabrication: ["systeme", "gestion"],
    attente_validation_graphique: ["systeme", "gestion"],
    informations_manquantes: ["systeme", "gestion"],
    incident: ["stripe", "gestion", "systeme"],
    annulee: ["gestion", "stripe"],
  },
  informations_manquantes: {
    attente_validation_graphique: ["gestion", "atelier", "systeme"],
    prete_fabrication: ["gestion"],
    incident: ["gestion", "stripe", "systeme"],
    annulee: ["gestion", "stripe"],
  },
  attente_validation_graphique: {
    prete_fabrication: ["client", "gestion"],
    informations_manquantes: ["client", "gestion", "atelier"],
    incident: ["gestion", "stripe", "atelier", "systeme"],
    annulee: ["gestion", "stripe"],
  },
  prete_fabrication: {
    en_fabrication: ["atelier", "gestion"],
    attente_validation_graphique: ["atelier", "gestion", "systeme"],
    informations_manquantes: ["atelier", "gestion"],
    incident: ["atelier", "gestion", "stripe", "systeme"],
    annulee: ["gestion", "stripe"],
  },
  en_fabrication: {
    controle_qualite: ["atelier", "gestion"],
    incident: ["atelier", "gestion", "stripe", "systeme"],
  },
  controle_qualite: {
    prete_remise: ["atelier", "gestion"],
    en_fabrication: ["atelier", "gestion"],
    incident: ["atelier", "gestion", "stripe", "systeme"],
  },
  prete_remise: {
    remise: ["atelier", "gestion"],
    incident: ["atelier", "gestion", "stripe", "systeme"],
  },
  remise: { cloturee: ["systeme", "gestion"], incident: ["gestion", "stripe", "systeme"] },
  cloturee: { incident: ["gestion", "stripe"] },
  incident: {
    payee: ["gestion"],
    informations_manquantes: ["gestion"],
    attente_validation_graphique: ["gestion"],
    prete_fabrication: ["gestion"],
    en_fabrication: ["gestion"],
    controle_qualite: ["gestion"],
    prete_remise: ["gestion"],
    remise: ["gestion"],
    cloturee: ["gestion"],
    annulee: ["gestion", "stripe"],
  },
};

export const transitionPermise = (de: Etat, vers: Etat, acteur: Acteur) =>
  !!T[de]?.[vers]?.includes(acteur);

export const transitionsPour = (de: Etat, acteur: Acteur): Etat[] =>
  (Object.entries(T[de] ?? {}) as [Etat, Acteur[]][])
    .filter(([, a]) => a.includes(acteur))
    .map(([e]) => e);

/** États où l'argent doit être encaissé. `incident` et `annulee` n'en disent rien. */
export const ETATS_PAYES: Etat[] = [
  "payee", "informations_manquantes", "attente_validation_graphique", "prete_fabrication",
  "en_fabrication", "controle_qualite", "prete_remise", "remise", "cloturee",
];

/** Tant que la fabrication n'a pas démarré, le client peut encore changer d'avis. */
export const AVANT_FABRICATION: Etat[] = [
  "payee",
  "informations_manquantes",
  "attente_validation_graphique",
  "prete_fabrication",
];
export const modifiable = (e: Etat) => AVANT_FABRICATION.includes(e);

/** Points de contrôle physiques, tous confirmés par une personne (§40). */
export const CONTROLES = [
  ["etat", "Aucun choc, coulure ni rayure"],
  ["couleur", "Teinte conforme à la référence RAL"],
  ["finition", "Finition conforme"],
  ["graphique", "Visuels conformes : position, taille, tenue (ou sans objet)"],
  ["commande", "Conforme au dossier de commande"],
] as const;
export type ControleId = (typeof CONTROLES)[number][0];
