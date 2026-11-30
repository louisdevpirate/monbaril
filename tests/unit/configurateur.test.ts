import { describe, expect, it } from "vitest";
import { controler, tientDansZone, type Visuel } from "../../src/lib/offre/configuration";
import { DPI_MIN, FUT, ZONES, ZONE_IDS } from "../../src/lib/offre/produit";
import {
  azimutProche,
  cadrage,
  distanceCadrage,
  maillerContour,
  maillerVisuel,
  rayonVirole,
  surSurface,
  toucheVisuel,
  versDeveloppe,
  viserVirole,
  type Pose,
} from "../../src/components/configurateur/geometrie";
import {
  ajuster,
  bornesTaille,
  emplacement,
  poseInitiale,
  qualite,
  refusFichier,
  refusProportions,
  type FichierImporte,
} from "../../src/components/configurateur/visuels";
import { chercher, estClaire, familles, favoris, teintesDisponibles } from "../../src/components/configurateur/couleurs";
import {
  ETAT_INITIAL,
  bornerQuantite,
  depuisBrouillon,
  depuisUrl,
  serialiser,
  versConfiguration,
  type Etat,
} from "../../src/components/configurateur/etat";

const ID = "00000000-0000-4000-8000-000000000001";
const fichier = (largeurPx = 2800, hauteurPx = 1200): FichierImporte => ({
  id: ID,
  jeton: "j",
  largeurPx,
  hauteurPx,
  url: `/api/fichiers/${ID}?j=j`,
  nom: "logo.png",
});

describe("profil de la virole", () => {
  it("reste dans la plage relevée sur le modèle pour chaque bande", () => {
    for (const z of ZONE_IDS)
      for (let y = ZONES[z].yMin; y <= ZONES[z].yMax; y += 1) {
        expect(rayonVirole(y)).toBeGreaterThan(284.9);
        expect(rayonVirole(y)).toBeLessThan(290);
      }
  });
  it("trouve les deux nervures entre les bandes, sans dépasser le diamètre hors tout", () => {
    expect(rayonVirole(300)).toBeGreaterThan(292);
    expect(rayonVirole(594)).toBeGreaterThan(294);
    for (let y = 0; y <= 910; y++) expect(rayonVirole(y)).toBeLessThanOrEqual(FUT.diametre / 2 + 0.01);
  });
});

describe("pose sur la tôle", () => {
  const pose: Pose = { zone: "milieu", x: 40, y: -10, largeur: 300, rotation: 30 };

  it("met x = 0 de face et les x positifs à droite", () => {
    const [x, y, z] = surSurface(0, 450);
    expect(x).toBeCloseTo(0);
    expect(y).toBe(450);
    expect(z).toBeGreaterThan(285);
    expect(surSurface(100, 450)[0]).toBeGreaterThan(0);
  });
  it("tourne dans le sens horaire : le haut du visuel part à droite", () => {
    const haut = versDeveloppe({ ...pose, x: 0, y: 0, rotation: 90 }, 0, 50);
    expect(haut.x).toBeCloseTo(50);
    expect(haut.y).toBeCloseTo(450);
  });
  it("ne flotte ni ne pénètre : chaque sommet à 0,8 mm de la tôle", () => {
    const m = maillerVisuel(pose, 0.5);
    for (let i = 0; i < m.positions.length; i += 3) {
      const r = Math.hypot(m.positions[i], m.positions[i + 2]) * 1000;
      const jeu = r - rayonVirole(m.positions[i + 1] * 1000);
      expect(jeu).toBeGreaterThan(0.75);
      expect(jeu).toBeLessThan(0.85);
    }
    expect(Math.max(...m.indices)).toBe(m.positions.length / 3 - 1);
  });
  it("garde les vraies dimensions le long du développé", () => {
    const m = maillerVisuel({ ...pose, rotation: 0, x: 0 }, 0.5);
    const a = (i: number) => Math.atan2(m.positions[i * 3], m.positions[i * 3 + 2]) * (FUT.diametreVirole / 2);
    const nx = m.uv.findIndex((v, i) => i % 2 === 0 && v === 1) / 2;
    expect(a(nx) - a(0)).toBeCloseTo(300, 1);
  });
  it("sait dire si un point est sur le visuel tourné", () => {
    for (const [u, v, dedans] of [[0, 0, true], [149, 74, true], [151, 0, false], [0, -76, false]] as const) {
      const d = versDeveloppe(pose, u, v);
      expect(toucheVisuel(pose, 0.5, d.x, d.y)).toBe(dedans);
    }
  });
  it("le contour épouse la bande", () => {
    const { positions } = maillerContour("haute");
    const ys = Array.from(positions).filter((_, i) => i % 3 === 1).map((v) => v * 1000);
    expect(Math.min(...ys)).toBeCloseTo(ZONES.haute.yMin, -1);
    expect(Math.max(...ys)).toBeCloseTo(ZONES.haute.yMax, -1);
  });
});

describe("visée et caméra", () => {
  it("un rayon de face touche le centre, un rayon à côté ne touche rien", () => {
    expect(viserVirole([0, 0.45, 3], [0, 0, -1])).toEqual({ x: 0, y: 450 });
    expect(viserVirole([1, 0.45, 3], [0, 0, -1])).toBeNull();
    expect(viserVirole([0, 3, 0], [0, -1, 0])).toBeNull();
    expect(viserVirole([0, 0.45, 3], [0, 0, 1])).toBeNull();
  });
  it("prend le chemin le plus court et recule sur écran étroit", () => {
    expect(azimutProche(3, -3)).toBeCloseTo(2 * Math.PI - 3);
    expect(azimutProche(0.1, 0)).toBeCloseTo(0);
    const c = cadrage("face");
    expect(distanceCadrage(c, 27, 0.45)).toBeGreaterThan(distanceCadrage(c, 27, 1.6));
  });
  it("aucune vue ne passe sous le sol", () => {
    for (const v of ["accueil", "face", "dos", "dessus", "haute", "milieu", "basse"] as const)
      expect(cadrage(v).polaire).toBeLessThan(Math.PI / 2 - 0.03);
  });
});

describe("règles des visuels", () => {
  it("refuse formats et poids hors contrat", () => {
    expect(refusFichier({ type: "image/svg+xml", size: 10 })).toMatch(/PNG, JPEG ou WebP/);
    expect(refusFichier({ type: "image/png", size: 5 * 1024 * 1024 })).toMatch(/5 Mo/);
    expect(refusFichier({ type: "image/webp", size: 1000 })).toBeNull();
    expect(refusProportions("milieu", 8)).not.toBeNull();
    expect(refusProportions("milieu", 1)).toBeNull();
  });
  it("pose l'image centrée, dans la bande et nette quand c'est possible", () => {
    for (const z of ZONE_IDS)
      for (const f of [fichier(), fichier(300, 300), fichier(600, 2400), fichier(6000, 200)]) {
        const v = poseInitiale(z, f);
        expect(tientDansZone(v, f.hauteurPx / f.largeurPx)).toBe(true);
        expect(v.x).toBe(0);
        expect(qualite(f.largeurPx, v.largeur).niveau).toBe("nette");
      }
  });
  it("rien de ce que fait le client ne sort de la bande ni sous le seuil d'impression", () => {
    const f = fichier(900, 640);
    let v: Visuel = poseInitiale("basse", f);
    let graine = 7;
    const alea = (n: number) => ((graine = (graine * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * n;
    for (let i = 0; i < 800; i++) {
      v = ajuster(v, [{ x: alea(900) }, { y: alea(400) }, { largeur: Math.abs(alea(900)) }, { rotation: alea(180) }][i % 4], f);
      const { erreurs } = controler(
        { version: 1, offre: "custom", ral: "RAL 2008", finition: "mat", modele: null, visuels: [v], droitsDeclares: true },
        [f]
      );
      expect(erreurs).toEqual([]);
    }
  });
  it("borne la taille par la définition de l'image", () => {
    const b = bornesTaille("haute", fichier(600, 300), 0);
    expect(b.limite).toBe("definition");
    expect(b.max).toBeCloseTo((600 / DPI_MIN) * 25.4);
    expect(bornesTaille("haute", fichier(6000, 3000), 0).limite).toBe("bande");
  });
  it("parle sans jargon", () => {
    expect(qualite(1000, 100).titre).toBe("Impression nette");
    expect(qualite(1000, 250).niveau).toBe("moyenne");
    expect(qualite(100, 250).niveau).toBe("insuffisante");
    expect(emplacement({ x: 0, y: 0.2, rotation: 0 })).toBe("centré");
    expect(emplacement({ x: -12, y: 8, rotation: 90 })).toBe("12 mm vers la gauche, 8 mm vers le haut, tourné de 90° vers la droite");
  });
});

describe("nuancier", () => {
  const t = teintesDisponibles();
  it("cherche par code ou par nom sans accents", () => {
    expect(chercher(t, "7016").map((c) => c.code)).toEqual(["RAL 7016"]);
    expect(chercher(t, "ral2008").map((c) => c.code)).toEqual(["RAL 2008"]);
    expect(chercher(t, "orange rouge clair").map((c) => c.code)).toEqual(["RAL 2008"]);
    expect(chercher(t, "zzz")).toEqual([]);
    expect(chercher(t, " ")).toHaveLength(t.length);
  });
  it("range toutes les teintes dans une famille et retire les indisponibles", () => {
    expect(familles(t).reduce((n, f) => n + f.teintes.length, 0)).toBe(t.length);
    const hors = new Set(["RAL 2008"]);
    expect(teintesDisponibles(hors)).toHaveLength(t.length - 1);
    expect(favoris(hors).some((c) => c.code === "RAL 2008")).toBe(false);
  });
  it("choisit un trait lisible", () => {
    expect(estClaire("#F1ECE1")).toBe(true);
    expect(estClaire("#0A0A0A")).toBe(false);
  });
});

describe("état", () => {
  const custom: Etat = {
    ...ETAT_INITIAL,
    offre: "custom",
    fichiers: [fichier()],
    visuels: [poseInitiale("milieu", fichier())],
    droits: true,
    quantite: 2,
  };
  it("lit l'URL et ignore l'inconnu", () => {
    expect(depuisUrl("?offre=custom&ral=7016&finition=mat")).toEqual({ offre: "custom", ral: "RAL 7016", finition: "mat" });
    expect(depuisUrl("?ral=RAL%209010")).toEqual({ ral: "RAL 9010" });
    expect(depuisUrl("?offre=gratuit&ral=0000&finition=or")).toEqual({});
  });
  it("n'ouvre pas Signature tant qu'aucun modèle n'est en vente", () => {
    expect(depuisUrl("?offre=signature")).toEqual({});
    expect(depuisBrouillon(JSON.stringify({ ...JSON.parse(serialiser(ETAT_INITIAL)), offre: "signature" })).offre).toBeUndefined();
  });
  it("n'envoie les visuels que pour Custom", () => {
    expect(versConfiguration(custom).visuels).toHaveLength(1);
    const mono = versConfiguration({ ...custom, offre: "monochrome" });
    expect(mono.visuels).toEqual([]);
    expect(mono.droitsDeclares).toBe(false);
    expect(controler(mono, []).erreurs).toEqual([]);
  });
  it("restaure un brouillon, sans la déclaration de droits", () => {
    const r = depuisBrouillon(serialiser(custom));
    expect(r).toMatchObject({ offre: "custom", quantite: 2, visuels: custom.visuels });
    expect(r.droits).toBeUndefined();
  });
  it("survit à un brouillon abîmé ou orphelin", () => {
    expect(depuisBrouillon(null)).toEqual({});
    expect(depuisBrouillon("{")).toEqual({});
    expect(depuisBrouillon('{"v":9}')).toEqual({});
    const orphelin = { ...JSON.parse(serialiser(custom)), fichiers: [], ral: "RAL 0000", quantite: 99 };
    expect(depuisBrouillon(JSON.stringify(orphelin))).toMatchObject({ visuels: [], quantite: 4 });
  });
  it("borne la quantité", () => {
    expect([bornerQuantite(0), bornerQuantite(3), bornerQuantite(12), bornerQuantite(NaN)]).toEqual([1, 3, 4, 1]);
  });
});
