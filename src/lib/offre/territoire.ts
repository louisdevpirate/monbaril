/**
 * Territoire commercial de la phase 1 (Master Spec §8, §34).
 *
 * Deux modes, vérifiés par le serveur AVANT toute création de paiement :
 *  - retrait à l'atelier de Longvic (adresse déjà publiée, sur rendez-vous) ;
 *  - livraison locale, fermée tant que le fondateur n'a pas fixé son tarif.
 *
 * Ouvrir le territoire = modifier ce fichier, rien d'autre.
 */
export type ModeRemise = "retrait" | "livraison";

/** Les 23 communes de Dijon Métropole. */
export const COMMUNES_METROPOLE: { nom: string; cp: string[] }[] = [
  { nom: "Ahuy", cp: ["21121"] },
  { nom: "Bressey-sur-Tille", cp: ["21560"] },
  { nom: "Bretenière", cp: ["21110"] },
  { nom: "Chenôve", cp: ["21300"] },
  { nom: "Chevigny-Saint-Sauveur", cp: ["21800"] },
  { nom: "Corcelles-les-Monts", cp: ["21160"] },
  { nom: "Daix", cp: ["21121"] },
  { nom: "Dijon", cp: ["21000"] },
  { nom: "Fénay", cp: ["21600"] },
  { nom: "Flavignerot", cp: ["21160"] },
  { nom: "Fontaine-lès-Dijon", cp: ["21121"] },
  { nom: "Hauteville-lès-Dijon", cp: ["21121"] },
  { nom: "Longvic", cp: ["21600"] },
  { nom: "Magny-sur-Tille", cp: ["21110"] },
  { nom: "Marsannay-la-Côte", cp: ["21160"] },
  { nom: "Neuilly-Crimolois", cp: ["21800"] },
  { nom: "Ouges", cp: ["21600"] },
  { nom: "Perrigny-lès-Dijon", cp: ["21160"] },
  { nom: "Plombières-lès-Dijon", cp: ["21370"] },
  { nom: "Quetigny", cp: ["21800"] },
  { nom: "Saint-Apollinaire", cp: ["21850"] },
  { nom: "Sennecey-lès-Dijon", cp: ["21800"] },
  { nom: "Talant", cp: ["21240"] },
];

export const REMISE = {
  retrait: {
    actif: true,
    /** Départements dont les habitants peuvent commander en retrait. */
    departements: ["21"],
    lieu: "Atelier MonBaril — 330 rue de la Via Agrippa, 21600 Longvic",
    consigne: "Sur rendez-vous, convenu par e-mail une fois le baril prêt.",
    frais: 0,
  },
  livraison: {
    /**
     * Fermée par défaut : le tarif, les créneaux et le véhicule ne sont pas
     * validés. Passer à `true` exige un `frais` décidé par le fondateur.
     */
    actif: false,
    communes: COMMUNES_METROPOLE,
    frais: null as number | null,
  },
};

export type Eligibilite =
  | { eligible: true; frais: number }
  | { eligible: false; motif: string };

const normaliser = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .replace(/\bst\b/g, "saint")
    .trim();

export function verifierEligibilite(
  mode: ModeRemise,
  codePostal: string,
  commune: string
): Eligibilite {
  if (!/^\d{5}$/.test(codePostal)) {
    return { eligible: false, motif: "Indiquez un code postal français à cinq chiffres." };
  }
  if (mode === "retrait") {
    if (!REMISE.retrait.actif) {
      return { eligible: false, motif: "Le retrait à l'atelier n'est pas ouvert pour le moment." };
    }
    if (!REMISE.retrait.departements.some((d) => codePostal.startsWith(d))) {
      return {
        eligible: false,
        motif:
          "Nous vendons pour l'instant uniquement autour de Dijon (Côte-d'Or). Laissez-nous votre adresse : nous vous préviendrons dès l'ouverture chez vous.",
      };
    }
    return { eligible: true, frais: REMISE.retrait.frais };
  }

  if (!REMISE.livraison.actif || REMISE.livraison.frais === null) {
    return {
      eligible: false,
      motif: "La livraison locale n'est pas encore ouverte. Le retrait à Longvic est gratuit.",
    };
  }
  const c = REMISE.livraison.communes.find(
    (x) => x.cp.includes(codePostal) && normaliser(x.nom) === normaliser(commune)
  );
  if (!c) {
    return {
      eligible: false,
      motif: "Nous livrons uniquement dans les communes de Dijon Métropole.",
    };
  }
  return { eligible: true, frais: REMISE.livraison.frais };
}
