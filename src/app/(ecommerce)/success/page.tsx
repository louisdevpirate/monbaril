"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import CTAButton from "@/components/ui/CTAButton";
import { appeler } from "@/components/commerce/champs";
import { useCart } from "@/hooks/useCart";
import { trackPurchase } from "@/lib/analytics/gtag";
import { OFFRE_LABEL, formatEuros, type OffreId } from "@/lib/offre/tarif";

interface Resultat {
  numero: string;
  payee: boolean;
  email: string;
  total: number;
  suivi: string;
  lignes: { offre: OffreId; libelle: string; quantite: number; prixUnitaire: number; configurationId: string }[];
}

function Contenu() {
  const id = useSearchParams().get("session_id");
  const { cart, ready, removeFromCart } = useCart();
  const [r, setR] = useState<Resultat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const vu = useRef(false);
  const [payees, setPayees] = useState<string[]>([]);

  useEffect(() => {
    if (!id) {
      setErreur("Référence de paiement absente.");
      return;
    }
    let vivant = true;
    let essais = 0;
    const lire = async () => {
      try {
        const x = await appeler<Resultat>(`/api/commandes/par-session?session_id=${encodeURIComponent(id)}`);
        if (!vivant) return;
        setR(x);
        if (x.payee) {
          if (vu.current) return;
          vu.current = true;
          setPayees(x.lignes.map((l) => l.configurationId));
          try {
            sessionStorage.removeItem("monbaril:commande:cle");
          } catch {
            /* stockage indisponible */
          }
          trackPurchase({
            transactionId: x.numero,
            value: x.total / 100,
            items: x.lignes.map((l) => ({ item_id: l.offre, item_name: `Baril ${OFFRE_LABEL[l.offre]}`, price: l.prixUnitaire / 100, quantity: l.quantite })),
          });
        } else if (++essais < 10) setTimeout(lire, 2500);
      } catch (e) {
        if (vivant) setErreur((e as Error).message);
      }
    };
    lire();
    return () => {
      vivant = false;
    };
  }, [id]);

  // Seuls les barils de CETTE commande quittent le panier : recharger une
  // ancienne confirmation n'en vide pas un nouveau.
  useEffect(() => {
    if (!ready) return;
    for (const i of cart) if (payees.includes(i.configurationId)) void removeFromCart(i.id, true);
  }, [ready, payees, cart, removeFromCart]);

  if (erreur) {
    return (
      <>
        <h1 className="font-bebas-neue uppercase text-5xl">Nous vérifions votre commande</h1>
        <p className="mt-5 text-gray-600 max-w-xl leading-relaxed">{erreur} Si votre paiement est passé, vous recevrez sa confirmation par e-mail ; aucun paiement n&apos;est perdu.</p>
        <div className="mt-8"><CTAButton href="/aide">Nous écrire</CTAButton></div>
      </>
    );
  }
  if (!r) return <div className="h-64 rounded-2xl bg-[#f5f0ea] anim-shimmer" aria-label="Chargement" />;
  return (
    <>
      <p className="text-orange-700 text-xs tracking-[0.3em] font-medium">+&nbsp;&nbsp;{r.numero}</p>
      <h1 className="mt-4 font-bebas-neue uppercase text-6xl lg:text-8xl leading-[0.9]">{r.payee ? "Merci. C'est confirmé." : "Paiement en cours"}</h1>
      <p className="mt-6 text-lg text-gray-600 max-w-xl leading-relaxed">
        {r.payee
          ? `Votre paiement de ${formatEuros(r.total)} est confirmé. La confirmation et votre lien de suivi partent à ${r.email} ; la facture vous attend sur la page de suivi. Fabrication à la commande, délai indicatif de 7 à 10 jours ouvrés : nous vous écrirons pour convenir du retrait à Longvic.`
          : "Votre banque n'a pas encore confirmé. Cette page se met à jour toute seule ; vous recevrez aussi un e-mail."}
      </p>
      <ul className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {r.lignes.map((l) => (
          <li key={l.configurationId} className="bg-[#f5f0ea] rounded-2xl overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/configurations/${l.configurationId}/apercu`} alt={l.libelle} className="w-full aspect-square object-contain" />
            <p className="p-5 text-sm"><strong className="font-semibold">Baril {OFFRE_LABEL[l.offre]} × {l.quantite}</strong><br />{l.libelle}</p>
          </li>
        ))}
      </ul>
      {/* Lien plein : l'URL porte un jeton, elle ne doit pas passer par le routeur suivi. */}
      <a href={r.suivi} className="mt-10 inline-flex items-center h-14 px-8 rounded-lg bg-orange-500 text-white">Suivre ma commande</a>
    </>
  );
}

export default function SuccessPage() {
  return (
    <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-16 min-h-[70vh]">
      <Suspense fallback={null}><Contenu /></Suspense>
    </div>
  );
}
