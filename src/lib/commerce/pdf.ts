import "server-only";
import { jsPDF } from "jspdf";
import sharp from "sharp";
import { findRal } from "@/lib/ral";
import { encombrement, type Configuration } from "@/lib/offre/configuration";
import { CIRCONFERENCE_VIROLE, FINITION_INFO, FUT, ZONES, hauteurZone } from "@/lib/offre/produit";
import { MENTION_TVA, OFFRE_LABEL, PALIERS_ENTREPRISE, PRIX_UNITAIRE, formatEuros } from "@/lib/offre/tarif";
import { REMISE } from "@/lib/offre/territoire";
import { lireFichier } from "./fichiers";
import { un } from "./db";
import type { Commande, FactureDonnees, Ligne } from "./commandes";
import type { Devis } from "./devis";
import { CONTROLES } from "./etats";

const M = 18;
const L = 210 - 2 * M;
/** Les polices standard de jsPDF ignorent les espaces insécables fines et l'euro étroit. */
const s = (t: string) => t.replace(/[  ]/g, " ").replace(/[’]/g, "'").replace(/[×]/g, "x").replace(/[–—]/g, "-");

function entete(d: jsPDF, titre: string, ref: string) {
  d.setFont("helvetica", "bold").setFontSize(16).setTextColor(22, 20, 18).text("MonBaril", M, 20);
  d.setFillColor(249, 115, 22).rect(M, 23.5, 12, 1.2, "F");
  d.setFontSize(18).text(s(titre), 210 - M, 20, { align: "right" });
  d.setFont("helvetica", "normal").setFontSize(9).setTextColor(110).text(s(ref), 210 - M, 26, { align: "right" });
  d.setTextColor(22, 20, 18);
}

const pied = (d: jsPDF, texte: string) => {
  const n = d.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    d.setPage(i);
    d.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(120);
    d.text(s(texte), M, 287);
    d.text(`${i}/${n}`, 210 - M, 287, { align: "right" });
  }
};

function paires(d: jsPDF, y: number, l: [string, string][]) {
  for (const [k, v] of l) {
    d.setFont("helvetica", "normal").setFontSize(10);
    const lignes = d.splitTextToSize(s(v || "-"), L - 48) as string[];
    d.setFont("helvetica", "normal").setFontSize(9).setTextColor(110).text(s(k), M, y);
    d.setFontSize(10).setTextColor(22, 20, 18).text(lignes, M + 48, y);
    y += 5.2 * lignes.length + 1.2;
  }
  return y;
}

const sortie = (d: jsPDF) => Buffer.from(d.output("arraybuffer"));

async function vignette(contenu: Buffer, max = 700): Promise<{ data: string; w: number; h: number }> {
  const r = await sharp(contenu).resize(max, max, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#fff" }).jpeg({ quality: 80 }).toBuffer({ resolveWithObject: true });
  return { data: `data:image/jpeg;base64,${r.data.toString("base64")}`, w: r.info.width, h: r.info.height };
}

type LigneDossier = Ligne & { donnees: Configuration; avertissements: { message: string }[] };

/** Dossier de fabrication : se lit seul, sans retranscription (§37). */
export async function dossierPdf(c: Commande, lignes: LigneDossier[], version: string, bat = false): Promise<Buffer> {
  const TITRE = bat ? "Bon à tirer" : "Dossier de fabrication";
  const d = new jsPDF({ unit: "mm", format: "a4", compress: true });
  entete(d, TITRE, `${c.numero} - version ${version}`);
  let y = paires(d, 38, [
    ["Commande", c.numero],
    ["Client", c.nom + (c.entreprise ? ` (${c.entreprise})` : "")],
    ["Payée le", c.paye_le ? new Date(c.paye_le).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "NON PAYÉE : NE PAS FABRIQUER"],
    ["Quantité totale", `${lignes.reduce((n, l) => n + l.quantite, 0)} baril(s)`],
    ["Remise", c.mode_remise === "retrait" ? "Retrait à l'atelier, sur rendez-vous" : `Livraison : ${c.adresse}, ${c.code_postal} ${c.commune}`],
    ["Bon à tirer", c.bat_approuve_le ? `Approuvé le ${new Date(c.bat_approuve_le).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}` : lignes.some((l) => l.avertissements.length) ? "REQUIS, NON APPROUVÉ" : "Non requis (configuration validée à la commande)"],
  ]);
  d.setFont("helvetica", "bold").setFontSize(8.5).setTextColor(190, 60, 0);
  d.text(s(bat ? "Vérifiez teinte, finition, position et taille avant d'approuver." : "La version en ligne fait foi : vérifiez le numéro de version avant de commencer."), M, y + 3);
  y += 10;

  for (const [i, l] of lignes.entries()) {
    if (i > 0 || y > 150) {
      d.addPage();
      entete(d, TITRE, `${c.numero} - article ${i + 1}/${lignes.length}`);
      y = 38;
    }
    const ral = findRal(l.donnees.ral);
    d.setDrawColor(22, 20, 18).setLineWidth(0.4).line(M, y, 210 - M, y);
    d.setFont("helvetica", "bold").setFontSize(13).setTextColor(22, 20, 18);
    d.text(s(`Article ${i + 1} - Baril ${OFFRE_LABEL[l.offre]} x ${l.quantite}`), M, y + 8);
    if (ral) d.setFillColor(ral.hex).setDrawColor(150).rect(210 - M - 16, y + 3, 16, 10, "FD");
    y = paires(d, y + 17, [
      ["Teinte (fait foi)", `${l.donnees.ral}${ral ? ` ${ral.name}` : ""}`],
      ["Finition", FINITION_INFO[l.donnees.finition].label],
      ...(l.donnees.modele ? ([["Modèle Signature", l.donnees.modele]] as [string, string][]) : []),
      ["Configuration", l.configuration_id],
      ["Visuels", l.donnees.visuels.length ? `${l.donnees.visuels.length} - voir pages suivantes` : "Aucun"],
      ...(l.avertissements.length ? ([["À contrôler", l.avertissements.map((a) => a.message).join(" ")]] as [string, string][]) : []),
    ]);
    const ap = await un<{ apercu: Buffer | null }>(`select apercu from commerce.configurations where id=$1`, [l.configuration_id]);
    if (ap?.apercu) {
      const v = await vignette(ap.apercu);
      const h = Math.min(90, 284 - y - 12);
      if (h > 40) {
        d.addImage(v.data, "JPEG", M, y + 2, (h * v.w) / v.h, h);
        d.setFontSize(7.5).setTextColor(120).text(s("Aperçu 3D indicatif : les cotes ci-après font foi."), M, y + h + 6);
        y += h + 10;
      }
    }
    for (const vis of l.donnees.visuels) {
      const f = await lireFichier(vis.fichierId);
      if (!f) continue;
      const z = ZONES[vis.zone];
      const H = hauteurZone(vis.zone);
      const ratio = f.hauteur_px / f.largeur_px;
      const e = encombrement(vis, ratio);
      d.addPage();
      entete(d, z.label, `${c.numero} - article ${i + 1} - ${OFFRE_LABEL[l.offre]}`);
      const ech = Math.min(L / z.largeur, 90 / H);
      const x0 = M + (L - z.largeur * ech) / 2;
      const y0 = 42;
      const cx = x0 + (z.largeur / 2 + vis.x) * ech;
      const cy = y0 + (H / 2 - vis.y) * ech;
      if (ral) d.setFillColor(ral.hex).rect(x0, y0, z.largeur * ech, H * ech, "F");
      const pos = await sharp(f.contenu).resize(900, 900, { fit: "inside", withoutEnlargement: true }).ensureAlpha()
        .rotate(vis.rotation, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
      d.addImage(`data:image/png;base64,${pos.toString("base64")}`, "PNG", cx - (e.largeur * ech) / 2, cy - (e.hauteur * ech) / 2, e.largeur * ech, e.hauteur * ech, undefined, "FAST");
      d.setDrawColor(60).setLineWidth(0.3).setLineDashPattern([2, 1.5], 0).rect(x0, y0, z.largeur * ech, H * ech).setLineDashPattern([], 0);
      d.setDrawColor(249, 115, 22).line(x0 + (z.largeur * ech) / 2, y0 - 3, x0 + (z.largeur * ech) / 2, y0 + H * ech + 3);
      d.setFontSize(7.5).setTextColor(120).text(s(`Développé vu de l'extérieur - échelle 1:${(1 / ech).toFixed(1)} - trait orange : axe de face`), M, y0 + H * ech + 9);
      const bas = z.yMin + H / 2 + vis.y - e.hauteur / 2;
      paires(d, y0 + H * ech + 18, [
        ["Fichier à imprimer", `visuel-${vis.zone} (${f.largeur_px} x ${f.hauteur_px} px, ${Math.round(f.largeur_px / (vis.largeur / 25.4))} ppp à cette taille)`],
        ["Dimensions posées", `${vis.largeur.toFixed(0)} x ${(vis.largeur * ratio).toFixed(0)} mm (avant rotation)`],
        ["Rotation", `${vis.rotation.toFixed(0)}° sens horaire`],
        ["Centre / axe de face", `${vis.x.toFixed(0)} mm (${vis.x >= 0 ? "vers la droite" : "vers la gauche"}), le long du développé`],
        ["Bas du visuel / sol", `${bas.toFixed(0)} mm`],
        ["Haut du visuel / sol", `${(bas + e.hauteur).toFixed(0)} mm`],
        ["Bande", `${z.label} : de ${z.yMin} à ${z.yMax} mm du sol, ${z.largeur} mm de développé (circonférence ${CIRCONFERENCE_VIROLE.toFixed(0)} mm)`],
        ["Droits", l.donnees.droitsDeclares ? "Déclarés par le client" : "NON DÉCLARÉS : suspendre"],
      ]);
    }
  }

  if (bat) {
    pied(d, `${c.numero} - version ${version} - rendu indicatif, la référence RAL et les cotes font foi`);
    return sortie(d);
  }
  d.addPage();
  entete(d, "Contrôle qualité", c.numero);
  d.setFontSize(10).setFont("helvetica", "normal");
  y = 42;
  for (const [, label] of CONTROLES) {
    d.setDrawColor(60).rect(M, y - 4, 5, 5);
    d.text(s(label), M + 9, y);
    y += 10;
  }
  paires(d, y + 8, [["Contrôlé par", "______________________________"], ["Date", "______________________________"], ["Réserves", "______________________________"]]);
  d.setFontSize(8.5).setTextColor(110).text(s("Reporter ce contrôle dans le dossier en ligne : c'est lui qui prévient le client."), M, y + 40);
  pied(d, `${c.numero} - version ${version} - fût ${FUT.hauteur} x ${FUT.diametre} mm, env. ${FUT.masseKg} kg`);
  return sortie(d);
}

export async function facturePdf(f: FactureDonnees): Promise<Buffer> {
  const d = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const avoir = f.type === "avoir";
  const date = new Date(f.emiseLe).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
  entete(d, avoir ? "Avoir" : "Facture", f.numero);
  let y = paires(d, 38, [
    ["Vendeur", "MonBaril - Louis Dole, entreprise individuelle (EI) - SIRET 953 361 540 00016 - 330 rue de la Via Agrippa, 21600 Longvic - contact@monbaril.fr"],
    ["Client", f.client],
    ["Commande", f.commande],
    ...(f.facture ? ([["Facture d'origine", f.facture]] as [string, string][]) : []),
    ["Date", date],
  ]);
  y += 8;
  d.setFont("helvetica", "bold").setFontSize(9);
  d.text("Désignation", M, y).text("Qté", 130, y, { align: "right" }).text("P.U.", 160, y, { align: "right" }).text("Total", 210 - M, y, { align: "right" });
  d.line(M, y + 2, 210 - M, y + 2);
  y += 8;
  d.setFont("helvetica", "normal");
  const signe = avoir ? "- " : "";
  for (const l of f.lignes) {
    const t = d.splitTextToSize(s(l.designation), 98) as string[];
    d.text(t, M, y).text(String(l.quantite), 130, y, { align: "right" });
    d.text(s(signe + formatEuros(l.unitaire)), 160, y, { align: "right" }).text(s(signe + formatEuros(l.unitaire * l.quantite)), 210 - M, y, { align: "right" });
    y += 5 * t.length + 3;
  }
  d.line(M, y, 210 - M, y);
  d.setFont("helvetica", "bold").setFontSize(11).text("Total net", M, y + 8).text(s(signe + formatEuros(f.total)), 210 - M, y + 8, { align: "right" });
  d.setFont("helvetica", "normal").setFontSize(9).text(s(MENTION_TVA), M, y + 16);
  d.text(s(avoir ? `Remboursé le ${date} sur le moyen de paiement d'origine, via Stripe.` : `Payée par carte le ${date} via Stripe.`), M, y + 22);
  pied(d, "MonBaril - SIRET 953 361 540 00016 - monbaril.fr");
  return sortie(d);
}

export async function propositionPdf(v: Devis): Promise<Buffer> {
  const d = new jsPDF({ unit: "mm", format: "a4", compress: true });
  entete(d, "Proposition", v.numero);
  let y = paires(d, 40, [
    ["Pour", [v.entreprise, v.nom].filter(Boolean).join(" - ") || v.email],
    ["Date", new Date(v.cree_le).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })],
    ["Projet", `${v.quantite} barils${v.usage_prevu ? ` - ${v.usage_prevu}` : ""}`],
    ["Teinte", v.ral ?? "À définir ensemble"],
    ["Personnalisation", v.logo ? "Logo sur les bandes, selon vos fichiers" : "À votre teinte"],
    ...(v.commune ? ([["Commune", v.commune]] as [string, string][]) : []),
    ...(v.echeance ? ([["Échéance souhaitée", v.echeance]] as [string, string][]) : []),
  ]);
  y += 8;
  d.setFillColor(245, 240, 234).roundedRect(M, y, L, 34, 3, 3, "F");
  d.setFont("helvetica", "bold").setFontSize(22).setTextColor(22, 20, 18);
  if (v.chiffrage.type === "prix") {
    d.text(s(formatEuros(v.chiffrage.total)), M + 8, y + 16);
    d.setFont("helvetica", "normal").setFontSize(10).text(s(`${v.quantite} barils x ${formatEuros(v.chiffrage.unitaire)} l'unité`), M + 8, y + 25);
  } else if (v.chiffrage.type === "devis") {
    d.text("Sur devis", M + 8, y + 16);
    d.setFont("helvetica", "normal").setFontSize(10).text(s("50 unités et plus : nous étudions votre projet et revenons vers vous."), M + 8, y + 25);
  } else {
    d.text(s(`${formatEuros(PRIX_UNITAIRE.monochrome)} - ${formatEuros(PRIX_UNITAIRE.custom)}`), M + 8, y + 16);
    d.setFont("helvetica", "normal").setFontSize(10).text(s("Par baril, Monochrome ou Custom. Tarif dégressif dès 5 unités."), M + 8, y + 25);
  }
  y += 46;
  d.setFont("helvetica", "bold").setFontSize(11).text("Grille Entreprise", M, y);
  d.setFont("helvetica", "normal").setFontSize(10);
  for (const p of PALIERS_ENTREPRISE) {
    y += 7;
    d.text(s(p.max ? `${p.min} à ${p.max} unités` : `${p.min} unités et plus`), M, y);
    d.text(s(p.unitaire ? `${formatEuros(p.unitaire)} l'unité` : "sur devis"), M + 60, y);
  }
  y += 12;
  if (v.manquants.length) {
    d.setFont("helvetica", "bold").text("Il nous manque", M, y);
    d.setFont("helvetica", "normal");
    for (const m of v.manquants) {
      y += 6;
      d.text(s(`- ${m}`), M, y);
    }
    y += 12;
  }
  const notes = d.splitTextToSize(
    s(`Prix nets, ${MENTION_TVA}. Remise : ${REMISE.retrait.lieu}, sur rendez-vous ; toute autre modalité est chiffrée séparément. Proposition indicative, calculée automatiquement sur la grille en vigueur : elle devient ferme après validation écrite de la teinte, des visuels et des modalités de remise. Un bon à tirer est soumis à votre accord avant toute fabrication avec visuels. Vous déclarez détenir les droits sur les logos transmis.`),
    L
  );
  d.setFontSize(8.5).setTextColor(110).text(notes, M, y + 4);
  pied(d, "MonBaril - SIRET 953 361 540 00016 - contact@monbaril.fr - monbaril.fr/pro");
  return sortie(d);
}
