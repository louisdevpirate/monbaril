"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { findRal, type RalColor } from "@/lib/ral";
import { controler, type Verdict } from "@/lib/offre/configuration";
import type { FinitionId, ZoneId } from "@/lib/offre/produit";
import { MODELES_SIGNATURE, modelesEnVente } from "@/lib/offre/signature";
import { PRIX_UNITAIRE, type OffreId } from "@/lib/offre/tarif";
import { envoyerFichier } from "./api";
import {
  ETAT_INITIAL,
  bornerQuantite,
  depuisBrouillon,
  depuisUrl,
  offreOuverte,
  serialiser,
  versConfiguration,
  type Etat,
} from "./etat";
import { ajuster, poseInitiale, refusFichier, refusProportions, type FichierImporte } from "./visuels";
import type { Visuel } from "@/lib/offre/configuration";

export type EtatEnvoi = { etat: "envoi"; nom: string } | { etat: "erreur"; message: string };

const CLE = "monbaril:configurateur:v1";

/**
 * @param offreFigee la fiche produit verrouille son offre : le brouillon et
 *   l'URL n'y changent que la teinte, la finition et la quantité.
 */
export function useConfigurateur(offreFigee?: OffreId) {
  const cle = offreFigee ? `${CLE}:${offreFigee}` : CLE;
  const [etat, setEtat] = useState<Etat>({ ...ETAT_INITIAL, offre: offreFigee ?? ETAT_INITIAL.offre });
  const [zoneActive, setZoneActive] = useState<ZoneId | null>(null);
  const [envois, setEnvois] = useState<Partial<Record<ZoneId, EtatEnvoi>>>({});
  const [reprise, setReprise] = useState(false);
  const pret = useRef(false);
  const courant = useRef(etat);
  courant.current = etat;

  const changer = useCallback((m: Partial<Etat>) => setEtat((e) => ({ ...e, ...m })), []);

  // Reprise : brouillon d'abord, puis l'URL qui l'emporte (lien d'une campagne)
  useEffect(() => {
    let brouillon: Partial<Etat> = {};
    try {
      brouillon = depuisBrouillon(localStorage.getItem(cle));
    } catch {
      /* stockage bloqué : on repart de zéro */
    }
    const url = depuisUrl(window.location.search);
    const verrou: Partial<Etat> = offreFigee
      ? { offre: offreFigee, modele: null, visuels: [], fichiers: [] }
      : {};
    if ((brouillon.visuels?.length ?? 0) > 0 && !offreFigee) setReprise(true);
    setEtat((e) => ({ ...e, ...brouillon, ...url, ...verrou }));
    pret.current = true;
  }, [cle, offreFigee]);

  // Sauvegarde, en différé : un glisser ne doit pas écrire soixante fois par seconde
  useEffect(() => {
    if (!pret.current) return;
    const id = setTimeout(() => {
      try {
        localStorage.setItem(cle, serialiser(etat));
      } catch {
        /* quota ou navigation privée : le brouillon ne survivra pas */
      }
    }, 300);
    return () => clearTimeout(id);
  }, [cle, etat]);

  const oublierBrouillon = useCallback(() => {
    try {
      localStorage.removeItem(cle);
    } catch {
      /* rien à oublier */
    }
  }, [cle]);

  const fichierDe = useCallback(
    (v: Pick<Visuel, "fichierId">) => courant.current.fichiers.find((f) => f.id === v.fichierId),
    []
  );

  const choisirOffre = useCallback(
    (offre: OffreId) => {
      if (offreFigee || !offreOuverte(offre)) return;
      const m = offre === "signature" ? modelesEnVente()[0] : undefined;
      changer({
        offre,
        modele: m?.id ?? null,
        ...(m?.ral ? { ral: m.ral } : {}),
        ...(m?.finition ? { finition: m.finition } : {}),
      });
      setZoneActive(offre === "custom" ? "milieu" : null);
    },
    [changer, offreFigee]
  );

  const choisirModele = useCallback(
    (id: string) => {
      const m = modelesEnVente().find((x) => x.id === id);
      if (m) {
        changer({
          modele: id,
          ...(m.ral ? { ral: m.ral } : {}),
          ...(m.finition ? { finition: m.finition } : {}),
        });
      }
    },
    [changer]
  );

  const importer = useCallback(async (zone: ZoneId, fichier: File) => {
    const refus = refusFichier(fichier);
    if (refus) return setEnvois((e) => ({ ...e, [zone]: { etat: "erreur", message: refus } }));
    setEnvois((e) => ({ ...e, [zone]: { etat: "envoi", nom: fichier.name } }));
    try {
      const recu = await envoyerFichier(fichier);
      const forme = refusProportions(zone, recu.hauteurPx / recu.largeurPx);
      if (forme) throw new Error(forme);
      setEtat((e) => ({
        ...e,
        fichiers: [...e.fichiers.filter((f) => f.id !== recu.id), recu],
        visuels: [...e.visuels.filter((v) => v.zone !== zone), poseInitiale(zone, recu)],
        droits: false, // la déclaration portait sur les anciens fichiers
      }));
      setEnvois((e) => ({ ...e, [zone]: undefined }));
    } catch (erreur) {
      setEnvois((e) => ({
        ...e,
        [zone]: { etat: "erreur", message: erreur instanceof Error ? erreur.message : "Import impossible." },
      }));
    }
  }, []);

  const modifierVisuel = useCallback((zone: ZoneId, modif: Partial<Visuel>) => {
    setEtat((e) => ({
      ...e,
      visuels: e.visuels.map((v) => {
        if (v.zone !== zone) return v;
        const f = e.fichiers.find((x) => x.id === v.fichierId);
        return f ? ajuster(v, modif, f) : v;
      }),
    }));
  }, []);

  const supprimerVisuel = useCallback((zone: ZoneId) => {
    setEtat((e) => {
      const visuels = e.visuels.filter((v) => v.zone !== zone);
      return { ...e, visuels, droits: visuels.length > 0 && e.droits };
    });
    setEnvois((e) => ({ ...e, [zone]: undefined }));
  }, []);

  /** Le fichier n'est plus lisible (purgé, lien expiré) : on le dit, on ne bloque pas. */
  const visuelIllisible = useCallback((url: string) => {
    const f = courant.current.fichiers.find((x) => x.url === url);
    const perdu = f && courant.current.visuels.find((v) => v.fichierId === f.id);
    if (!perdu) return;
    setEtat((e) => ({ ...e, visuels: e.visuels.filter((v) => v.zone !== perdu.zone) }));
    setEnvois((e) => ({
      ...e,
      [perdu.zone]: {
        etat: "erreur",
        message: "Ce visuel n'est plus disponible. Importez-le à nouveau.",
      },
    }));
  }, []);

  const ral = findRal(etat.ral) as RalColor;
  const configuration = useMemo(() => versConfiguration(etat), [etat]);
  const verdict: Verdict = useMemo(
    () => controler(configuration, etat.fichiers),
    [configuration, etat.fichiers]
  );
  const modele = MODELES_SIGNATURE.find((m) => m.id === configuration.modele) ?? null;

  return {
    etat,
    ral,
    modele,
    configuration,
    verdict,
    prixUnitaire: PRIX_UNITAIRE[etat.offre],
    zoneActive: etat.offre === "custom" ? zoneActive : null,
    envois,
    envoiEnCours: Object.values(envois).some((e) => e?.etat === "envoi"),
    reprise,
    fermerReprise: useCallback(() => setReprise(false), []),
    offreFigee,
    setZoneActive,
    choisirOffre,
    choisirModele,
    choisirRal: useCallback((code: string) => changer({ ral: code }), [changer]),
    choisirFinition: useCallback((finition: FinitionId) => changer({ finition }), [changer]),
    choisirQuantite: useCallback((n: number) => changer({ quantite: bornerQuantite(n) }), [changer]),
    declarerDroits: useCallback((droits: boolean) => changer({ droits }), [changer]),
    importer,
    modifierVisuel,
    supprimerVisuel,
    visuelIllisible,
    fichierDe,
    oublierBrouillon,
  };
}

export type Configurateur = ReturnType<typeof useConfigurateur>;
export type { FichierImporte };
