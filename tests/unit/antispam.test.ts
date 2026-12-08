import { describe, expect, it } from "vitest";
import { DELAI_MIN_MS, compterLiens, desamorcer, estRobot, identiteSuspecte } from "@/lib/commerce/antispam";

// Le spam reçu le 7 décembre 2026 par le formulaire de contact.
const SPAM =
  "Un fût 200 L thermolaqué au four. Peut-on obtenir un devis ? Le catalogue est sur https://dropshare.online/fr/com/monbaril";
// Une vraie demande reçue le 1er octobre 2026.
const CLUB = "Bonjour je cherche à faire fabriquer des mange-debout avec notre logo, 2 barils il nous faudrait";

describe("antispam", () => {
  it("compte les liens, nus ou complets", () => {
    expect(compterLiens(SPAM)).toBe(1);
    expect(compterLiens(CLUB)).toBe(0);
    expect(compterLiens("voir dropshare.online")).toBe(1);
    expect(compterLiens("www.exemple.fr et https://a.fr/x")).toBe(2);
    expect(compterLiens(null)).toBe(0);
  });

  it("ne prend pas pour un lien une teinte, un prix ou notre domaine", () => {
    expect(compterLiens("RAL 7016, 1.5 m, 349,00 €")).toBe(0);
    expect(compterLiens("vu sur monbaril.fr")).toBe(0);
  });

  it("désamorce les liens", () => {
    expect(desamorcer(SPAM)).toContain("hxxps://dropshare[.]online/fr/com/monbaril");
    expect(desamorcer(SPAM)).not.toMatch(/https?:\/\//);
    expect(desamorcer(CLUB)).toBe(CLUB);
  });

  it("refuse lien, balise ou adresse dans un nom ou une société", () => {
    for (const ok of ["Club de foot", "Jean-Marc O'Neil", "Garage Dupont & Fils", "SARL L’Atelier"]) expect(identiteSuspecte(ok)).toBe(false);
    for (const ko of ["<b>Gagnant</b>", "Promo sur spam.xyz", "https://x.fr", "a@b.fr", "www.offre"]) expect(identiteSuspecte(ko)).toBe(true);
  });

  it("repère les robots : pot de miel, envoi éclair", () => {
    const t = 1_800_000_000_000;
    expect(estRobot("http://spam", undefined, t)).toBe(true);
    expect(estRobot("", t - 500, t)).toBe(true);
    expect(estRobot("", t - DELAI_MIN_MS - 1, t)).toBe(false);
    // Un agent ou un appel sans horodatage n'est pas jugé sur le délai.
    expect(estRobot(undefined, undefined, t)).toBe(false);
    expect(estRobot("  ", 0, t)).toBe(false);
  });
});
