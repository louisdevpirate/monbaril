import { describe, expect, it } from "vitest";
import { avantagePack, chiffrerBoutique, chiffrerEntreprise } from "@/lib/offre/tarif";
import { verifierEligibilite, COMMUNES_METROPOLE } from "@/lib/offre/territoire";
import { contraindre, controler, encombrement, tientDansZone, type Configuration } from "@/lib/offre/configuration";
import { ZONES, ZONE_IDS } from "@/lib/offre/produit";
import { ETATS, transitionPermise, transitionsPour } from "@/lib/commerce/etats";
import { contribution } from "@/lib/commerce/economie";
import { resoudre } from "@/lib/commerce/sav";
import { CATEGORIES } from "@/lib/commerce/categories";

const A = "11111111-1111-4111-8111-111111111111";
const base: Configuration = { version: 1, offre: "monochrome", ral: "RAL 2008", finition: "mat", visuels: [], droitsDeclares: false };
const custom = (v: Partial<Configuration["visuels"][0]> = {}, d = true): Configuration => ({ ...base, offre: "custom", droitsDeclares: d, visuels: [{ zone: "milieu", fichierId: A, x: 0, y: 0, largeur: 200, rotation: 0, ...v }] });
const F = [{ id: A, largeurPx: 2000, hauteurPx: 1000 }];

describe("grille officielle", () => {
  it("boutique", () => expect([chiffrerBoutique("monochrome", 1), chiffrerBoutique("signature", 1), chiffrerBoutique("custom", 2)]).toEqual([32900, 37900, 79800]));
  it.each([[5, 34900, 174500], [9, 34900, 314100], [10, 32900, 329000], [19, 32900, 625100], [20, 29900, 598000], [49, 29900, 1465100]])("%i unités", (n, u, t) =>
    expect(chiffrerEntreprise(n)).toEqual({ type: "prix", unitaire: u, total: t }));
  it("bornes", () => { expect(chiffrerEntreprise(4).type).toBe("standard"); expect(chiffrerEntreprise(50).type).toBe("devis"); expect(chiffrerEntreprise(5.5).type).toBe("standard"); });
  it("avantage réel", () => expect([avantagePack(5), avantagePack(10), avantagePack(20), avantagePack(50)]).toEqual([25000, 70000, 200000, null]));
  it("refuse une quantité absurde", () => { for (const n of [0, -1, 1.5, NaN]) expect(() => chiffrerBoutique("custom", n)).toThrow(); });
});

describe("territoire", () => {
  it("23 communes", () => expect(COMMUNES_METROPOLE).toHaveLength(23));
  it("retrait en Côte-d'Or", () => { expect(verifierEligibilite("retrait", "21000", "Dijon").eligible).toBe(true); expect(verifierEligibilite("retrait", "75011", "Paris").eligible).toBe(false); });
  it("livraison fermée par défaut", () => expect(verifierEligibilite("livraison", "21000", "Dijon").eligible).toBe(false));
  it("code postal douteux", () => { for (const c of ["", "2100", "21 000", "210000", "abcde"]) expect(verifierEligibilite("retrait", c, "").eligible).toBe(false); });
});

describe("configuration", () => {
  const codes = (c: Configuration, f = F) => controler(c, f).erreurs.map((e) => e.code);
  it("monochrome valide", () => expect(codes(base)).toEqual([]));
  it("custom valide", () => expect(codes(custom())).toEqual([]));
  it("teinte inconnue", () => expect(codes({ ...base, ral: "RAL 0000" })).toContain("ral"));
  it("visuel sur monochrome", () => expect(codes({ ...custom(), offre: "monochrome" })).toContain("visuels_interdits"));
  it("custom sans visuel", () => expect(codes({ ...custom(), visuels: [] })).toContain("visuel_requis"));
  it("droits", () => expect(codes(custom({}, false))).toContain("droits"));
  it("hors zone", () => { expect(codes(custom({ x: 300 }))).toContain("hors_zone"); expect(codes(custom({ largeur: 500 }))).toContain("hors_zone"); expect(codes(custom({ largeur: 250, rotation: 90 }))).toContain("hors_zone"); });
  it("résolution", () => { const f = [{ id: A, largeurPx: 400, hauteurPx: 200 }]; expect(codes(custom(), f)).toContain("resolution"); expect(controler(custom(), [{ id: A, largeurPx: 900, hauteurPx: 450 }]).avertissements).toHaveLength(1); });
  it("fichier absent", () => expect(codes(custom(), [])).toContain("fichier"));
  it("deux visuels sur une bande", () => { const c = custom(); expect(codes({ ...c, visuels: [c.visuels[0], c.visuels[0]] })).toContain("zone_double"); });
  it("signature non publiée", () => expect(codes({ ...base, offre: "signature", modele: "essai-technique" })).toContain("modele"));
  it("contraindre ramène toujours dans la zone", () => {
    for (const zone of ZONE_IDS) for (const ratio of [0.1, 0.5, 1, 2, 8]) for (const rotation of [0, 15, 45, 90, -120, 180]) for (const largeur of [30, 200, 1000]) for (const x of [-900, 0, 900]) {
      const v = contraindre({ zone, fichierId: A, x, y: x / 2, largeur, rotation }, ratio);
      expect(tientDansZone(v, ratio), JSON.stringify({ zone, ratio, rotation, largeur, x, v, e: encombrement(v, ratio) })).toBe(true);
    }
  });
  it("les zones tiennent sur le fût sans se chevaucher", () => { expect(ZONES.basse.yMax).toBeLessThan(ZONES.milieu.yMin); expect(ZONES.milieu.yMax).toBeLessThan(ZONES.haute.yMin); expect(ZONES.haute.yMax).toBeLessThan(910); });
});

describe("cycle de vie", () => {
  it("seul Stripe déclare un paiement", () => { for (const a of ["client", "systeme", "atelier", "gestion"] as const) expect(transitionPermise("attente_paiement", "payee", a)).toBe(false); });
  it("rien ne part de l'annulation", () => { for (const a of ["client", "systeme", "atelier", "gestion", "stripe"] as const) expect(transitionsPour("annulee", a)).toEqual([]); });
  it("pas de fabrication sans paiement", () => { for (const a of ["atelier", "gestion"] as const) expect(transitionPermise("attente_paiement", "en_fabrication", a)).toBe(false); });
  it("le client ne fabrique pas", () => { for (const e of ETATS) for (const v of ["en_fabrication", "controle_qualite", "prete_remise", "remise"] as const) expect(transitionPermise(e, v, "client")).toBe(false); });
});

describe("économie", () => {
  it("minimum de thermolaquage sur une pièce", () => { const c = contribution([{ offre: "monochrome", quantite: 1, prix_unitaire: 32900 }], 0); expect(c.coutsDirects).toBe(13000); expect(c.margeBrute).toBe(19900); expect(c.estime).toBe(true); });
  it("coûts réels prioritaires", () => expect(contribution([{ offre: "custom", quantite: 1, prix_unitaire: 39900 }], 0, 0, { fut: 6500 }).coutsDirects).toBe(6500));
});

describe("SAV", () => {
  it("chaque catégorie a une réponse", () => { for (const k of Object.keys(CATEGORIES) as (keyof typeof CATEGORIES)[]) expect(resoudre(k, "bonjour", null).reponse.length).toBeGreaterThan(20); });
  it("contenu sensible escaladé", () => expect(resoudre("dimensions", "je contacte mon avocat", null).etat).toBe("escalade"));
});
