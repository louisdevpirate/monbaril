"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import CTAButton from "@/components/ui/CTAButton";
import { Alerte, Case, Champ, appeler } from "@/components/commerce/champs";
import { useCart } from "@/hooks/useCart";
import { useUser } from "@/context/UserContext";
import { trackBeginCheckout } from "@/lib/analytics/gtag";
import { formatEuros } from "@/lib/offre/tarif";
import { COMMUNES_METROPOLE, REMISE, type Eligibilite, type ModeRemise } from "@/lib/offre/territoire";

const CLE_IDEM = "monbaril:commande:cle";

type Erreur = Error & { data?: { code?: string; suivi?: string; champs?: { champ: string; message: string }[] } };

export default function CommandePage() {
  const { cart, ready } = useCart();
  const { user } = useUser();
  const [f, setF] = useState({ nom: "", email: "", telephone: "", codePostal: "", commune: "", adresse: "" });
  const [mode, setMode] = useState<ModeRemise>("retrait");
  const [c, setC] = useState({ cgv: false, configuration: false, personnalise: false });
  const [elig, setElig] = useState<Eligibilite | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [attente, setAttente] = useState<"non" | "envoi" | "oui">("non");
  const alerte = useRef<HTMLDivElement>(null);

  const total = cart.reduce((s, i) => s + Math.round(i.price * 100) * i.quantity, 0);
  const custom = cart.some((i) => i.offre === "custom");

  useEffect(() => {
    if (user?.email) setF((x) => ({ ...x, email: x.email || user.email! }));
  }, [user]);

  // La zone est vérifiée dès le code postal : personne ne remplit tout pour rien.
  useEffect(() => {
    if (!/^\d{5}$/.test(f.codePostal)) return setElig(null);
    let vivant = true;
    const t = setTimeout(() => {
      appeler<Eligibilite>("/api/commandes/eligibilite", { mode, codePostal: f.codePostal, commune: f.commune })
        .then((e) => vivant && setElig(e))
        .catch(() => vivant && setElig(null));
    }, 250);
    return () => {
      vivant = false;
      clearTimeout(t);
    };
  }, [f.codePostal, f.commune, mode]);

  const maj = (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [e.target.name]: e.target.value });
  const communes = COMMUNES_METROPOLE.filter((x) => x.cp.includes(f.codePostal));

  const payer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (envoi) return;
    setErreur(null);
    if (elig && !elig.eligible) return;
    setEnvoi(true);
    const corps = {
      lignes: cart.map((i) => ({ configurationId: i.configurationId, quantite: i.quantity })),
      client: { nom: f.nom, email: f.email, telephone: f.telephone },
      remise: { mode, codePostal: f.codePostal, commune: f.commune, adresse: f.adresse },
    };
    // Même commande, même clé : un double clic ou un retour arrière ne crée pas
    // deux commandes. Une commande modifiée en reçoit une nouvelle.
    const pour = JSON.stringify(corps);
    // Gardée pour la session : revenir de Stripe reprend la même commande.
    let cle: string = crypto.randomUUID();
    try {
      const m = JSON.parse(sessionStorage.getItem(CLE_IDEM) ?? "null") as { cle: string; pour: string } | null;
      if (m?.pour === pour) cle = m.cle;
      else sessionStorage.setItem(CLE_IDEM, JSON.stringify({ cle, pour }));
    } catch {
      /* stockage indisponible : le serveur reste protégé par la clé en cours */
    }
    trackBeginCheckout(cart.map((i) => ({ item_id: i.offre, item_name: i.name, price: i.price, quantity: i.quantity })));
    try {
      const r = await appeler<{ url: string }>("/api/commandes", { cleIdempotence: cle, ...corps, consentements: c });
      window.location.assign(r.url);
    } catch (x) {
      const er = x as Erreur;
      if (er.data?.suivi) {
        window.location.assign(er.data.suivi);
        return;
      }
      if (er.data?.code === "idempotence") sessionStorage.removeItem(CLE_IDEM);
      setErreur(er.message);
      setEnvoi(false);
      setTimeout(() => alerte.current?.scrollIntoView({ block: "center" }), 0);
    }
  };

  if (ready && cart.length === 0) {
    return (
      <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-16 min-h-[60vh]">
        <h1 className="font-bebas-neue uppercase text-5xl">Rien à commander</h1>
        <p className="text-gray-600 my-6">Votre panier est vide.</p>
        <CTAButton href="/configurateur">Composer mon baril</CTAButton>
      </div>
    );
  }

  return (
    <form onSubmit={payer} className="max-w-[95%] mx-auto px-6 lg:px-10 py-12 lg:py-16">
      <h1 className="font-bebas-neue uppercase text-5xl lg:text-7xl leading-[0.9] text-gray-900">Votre commande</h1>
      <div className="mt-10 grid lg:grid-cols-[1fr_420px] gap-12 lg:gap-20 items-start">
        <div className="space-y-12">
          <fieldset className="space-y-5">
            <legend className="font-bebas-neue text-3xl mb-4">1. Où êtes-vous ?</legend>
            <p className="text-gray-700 leading-relaxed">Votre baril se retire gratuitement à Longvic, près de Dijon, sur rendez-vous.</p>
            <div className="grid sm:grid-cols-[180px_1fr] gap-5">
              <Champ label="Code postal" name="codePostal" inputMode="numeric" autoComplete="postal-code" maxLength={5} required value={f.codePostal} onChange={maj} />
              <Champ label="Commune" name="commune" autoComplete="address-level2" list="communes" required value={f.commune} onChange={maj} />
              <div className="sm:col-span-2"><Champ label="Adresse" name="adresse" autoComplete="street-address" required value={f.adresse} onChange={maj} aide={mode === "retrait" ? "Pour votre facture." : undefined} /></div>
              <datalist id="communes">{communes.map((x) => <option key={x.nom} value={x.nom} />)}</datalist>
            </div>
            {REMISE.livraison.actif && (
              <div className="flex gap-3">
                {(["retrait", "livraison"] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`px-5 h-12 rounded-lg border ${mode === m ? "bg-gray-900 text-white border-gray-900" : "border-gray-300"}`}>{m === "retrait" ? "Retrait à Longvic" : "Livraison locale"}</button>
                ))}
              </div>
            )}
            {elig?.eligible && mode === "retrait" && (
              <Alerte ton="info"><strong className="font-semibold">Retrait gratuit.</strong> {REMISE.retrait.lieu}. {REMISE.retrait.consigne}</Alerte>
            )}
            {elig && !elig.eligible && (
              <div className="rounded-2xl bg-[#f5f0ea] p-6 space-y-4" role="alert">
                <p className="text-gray-800 leading-relaxed">{elig.motif}</p>
                {attente === "oui" ? (
                  <p className="text-sm font-medium text-gray-900">C&apos;est noté, merci.</p>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input type="email" aria-label="Votre e-mail" placeholder="Votre e-mail" name="email" value={f.email} onChange={maj} className="h-12 px-4 rounded-lg border border-gray-300 bg-white shrink-0 sm:shrink sm:flex-1" />
                    <button
                      type="button"
                      disabled={attente === "envoi"}
                      className="h-12 px-6 rounded-lg bg-gray-900 text-white"
                      onClick={async () => {
                        setAttente("envoi");
                        try {
                          await appeler("/api/liste-attente", { email: f.email, codePostal: f.codePostal, commune: f.commune });
                          setAttente("oui");
                        } catch (x) {
                          setAttente("non");
                          setErreur((x as Error).message);
                        }
                      }}
                    >
                      Me prévenir
                    </button>
                  </div>
                )}
              </div>
            )}
          </fieldset>

          <fieldset className="space-y-5">
            <legend className="font-bebas-neue text-3xl mb-4">2. Vos coordonnées</legend>
            <Champ label="Nom et prénom" name="nom" autoComplete="name" required minLength={2} value={f.nom} onChange={maj} />
            <div className="grid sm:grid-cols-2 gap-5">
              <Champ label="E-mail" name="email" type="email" autoComplete="email" required value={f.email} onChange={maj} aide="Votre lien de suivi y sera envoyé." />
              <Champ label="Téléphone" name="telephone" type="tel" autoComplete="tel" required pattern="[+0-9 ().\-]{8,30}" title="Au moins 8 chiffres" value={f.telephone} onChange={maj} aide="Pour convenir du rendez-vous." />
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="font-bebas-neue text-3xl mb-4">3. Votre accord</legend>
            <Case name="configuration" checked={c.configuration} onChange={(v) => setC({ ...c, configuration: v })}>
              J&apos;ai vérifié ma configuration dans le récapitulatif (teinte RAL, finition, visuels). La teinte réelle peut différer de l&apos;écran : la référence RAL fait foi.
            </Case>
            {custom && (
              <Case name="personnalise" checked={c.personnalise} onChange={(v) => setC({ ...c, personnalise: v })}>
                Mon baril Custom est confectionné selon mes spécifications : il ne bénéficie pas du droit de rétractation (art. L.221-28 3° du Code de la consommation). Les garanties légales s&apos;appliquent.
              </Case>
            )}
            <Case name="cgv" checked={c.cgv} onChange={(v) => setC({ ...c, cgv: v })}>
              J&apos;accepte les <Link href="/terms" target="_blank" className="underline underline-offset-2">conditions générales de vente</Link> et j&apos;ai lu la <Link href="/privacy" target="_blank" className="underline underline-offset-2">politique de confidentialité</Link>.
            </Case>
          </fieldset>
        </div>

        <aside className="bg-[#f5f0ea] rounded-2xl p-7 lg:sticky lg:top-24">
          <h2 className="font-bebas-neue text-3xl mb-5">Récapitulatif</h2>
          <ul className="space-y-5">
            {cart.map((i) => (
              <li key={i.id} className="flex gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i.image} alt={`Aperçu : ${i.options ?? i.name}`} width={96} height={96} className="w-24 h-24 rounded-xl object-contain bg-white shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-gray-900">{i.name}{i.quantity > 1 && ` × ${i.quantity}`}</p>
                  <p className="text-sm text-gray-600">{i.options}</p>
                  <p className="text-sm text-gray-900 mt-1">{formatEuros(Math.round(i.price * 100) * i.quantity)}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-6 pt-5 border-t border-black/10 flex justify-between items-baseline">
            <span>Total à payer</span>
            <span className="font-bebas-neue text-4xl">{formatEuros(total + (elig?.eligible ? elig.frais : 0))}</span>
          </div>
          <p className="text-xs text-gray-600 mt-1 mb-6">TVA non applicable, art. 293 B du CGI. Fabrication à la commande, délai indicatif de 7 à 10 jours ouvrés.</p>
          <div ref={alerte} className="space-y-4">
            {erreur && <Alerte>{erreur}</Alerte>}
            <CTAButton type="submit" fullWidth showArrow={false} disabled={envoi || (!!elig && !elig.eligible)}>
              {envoi ? "Ouverture du paiement…" : "Commander avec obligation de paiement"}
            </CTAButton>
          </div>
          <p className="text-xs text-gray-600 mt-4">Paiement par carte sur la page sécurisée de Stripe. Nous ne voyons jamais votre carte.</p>
        </aside>
      </div>
    </form>
  );
}
