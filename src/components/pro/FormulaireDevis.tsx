"use client";

import { useEffect, useRef, useState } from "react";
import CTAButton from "@/components/ui/CTAButton";
import { useWebMCPTool } from "@/hooks/useWebMCPTool";
import {
  MENTION_TVA,
  chiffrerEntreprise,
  formatEuros,
  type Chiffrage,
} from "@/lib/offre/tarif";

const VIDE = {
  // Étape 1 : où envoyer la proposition.
  email: "",
  phone: "",
  // Étape 2 : tout est facultatif.
  name: "",
  company: "",
  sector: "",
  commune: "",
  usage: "",
  ral: "",
  deadline: "",
  logo: false,
  message: "",
  /** Pot de miel : invisible, doit rester vide. */
  site: "",
};
type Champs = typeof VIDE;

interface Reponse {
  reference: string;
  chiffrage?: Chiffrage | null;
  manquants?: string[];
  /** Absents si le serveur a écarté l'envoi (robot) : pas de seconde étape. */
  id?: string | null;
  jeton?: string | null;
}

const SECTEURS: [string, string][] = [
  ["concession", "Concession auto · moto"],
  ["garage", "Garage · Atelier"],
  ["restauration", "Bar · Restaurant · Hôtel"],
  ["retail", "Commerce · Showroom"],
  ["evenementiel", "Événementiel · Salon"],
  ["sport", "Salle de sport"],
  ["association", "Club · Association"],
  ["bureau", "Bureau · Coworking"],
  ["agence", "Agence créative"],
  ["autre", "Autre"],
];

const USAGES = [
  "Mobilier : table haute, mange-debout",
  "Décor d'accueil ou de salle",
  "Signalétique et identité visuelle",
  "Décor d'événement ou de stand",
  "Vitrine de commerce",
  "Objet promotionnel",
  "À définir ensemble",
];

const ECHEANCES = ["Moins d'un mois", "D'ici 1 à 3 mois", "Plus tard", "Pas de date précise"];

/** Libellés lisibles si l'API renvoie les noms de champs du contrat. */
const LIBELLES: Record<string, string> = {
  phone: "Un numéro de téléphone",
  usage: "L'usage prévu",
  ral: "La teinte souhaitée",
  logo: "Votre logo ou vos visuels",
  deadline: "Votre échéance",
  commune: "La commune du lieu à équiper",
  contraintes: "Vos contraintes particulières",
};

const champ =
  "w-full px-4 py-3 bg-white border border-[#1e3a8a]/25 rounded-none text-[#0a1a3c] placeholder:text-[#0a1a3c]/45 " +
  "focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-colors";
const etiquette = "block text-sm font-medium text-[#0a1a3c]/85 mb-1.5";

async function poster<T>(url: string, donnees: unknown, defaut: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(donnees) });
  } catch {
    throw new Error("Connexion interrompue. Vérifiez votre réseau puis réessayez.");
  }
  const corps = await res.json().catch(() => null);
  if (!res.ok || !corps) throw new Error(typeof corps?.erreur === "string" ? corps.erreur : defaut);
  return corps as T;
}

const ECHEC = "Votre demande n'est pas partie. Réessayez dans un instant, ou écrivez à contact@monbaril.fr.";

async function envoyer(donnees: Partial<Champs> & { quantity: number; ouvertLe?: number }): Promise<Reponse> {
  const r = await poster<Reponse>("/api/pro", donnees, ECHEC);
  if (!r.reference) throw new Error(ECHEC);
  return r;
}

/** Ce que la seconde étape transmet : le contact est déjà enregistré. */
const detailsDe = (c: Champs) => ({
  name: c.name,
  company: c.company,
  sector: c.sector,
  commune: c.commune,
  usage: c.usage,
  ral: c.ral,
  deadline: c.deadline,
  logo: c.logo,
  message: c.message,
  phone: c.phone,
});

export default function FormulaireDevis({
  quantite,
  onQuantite,
}: {
  quantite: number | null;
  onQuantite: (q: number | null) => void;
}) {
  const [champs, setChamps] = useState<Champs>(VIDE);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  /** Demande enregistrée à l'étape 1, en attente de précisions. */
  const [demande, setDemande] = useState<(Reponse & { quantite: number; email: string }) | null>(null);
  const [recu, setRecu] = useState<(Reponse & { quantite: number; email: string }) | null>(null);
  const confirmation = useRef<HTMLDivElement>(null);
  const etape2 = useRef<HTMLDivElement>(null);
  // Un humain ne remplit pas ce formulaire en 3 s : le serveur écarte les envois plus rapides.
  const ouvertLe = useRef(0);
  useEffect(() => {
    ouvertLe.current = Date.now();
  }, []);

  useEffect(() => {
    if (recu) confirmation.current?.focus();
  }, [recu]);
  useEffect(() => {
    if (demande) etape2.current?.focus();
  }, [demande]);

  const saisir = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    setChamps((p) => ({
      ...p,
      [name]: type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const terminer = (r: Reponse & { quantite: number; email: string }) => {
    setRecu(r);
    setDemande(null);
    setChamps(VIDE);
  };

  /** Étape 1 : la demande est enregistrée et la proposition part tout de suite. */
  const soumettreContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quantite || enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      const r = await envoyer({
        email: champs.email,
        phone: champs.phone,
        site: champs.site,
        quantity: quantite,
        ouvertLe: ouvertLe.current,
      });
      const suite = { ...r, quantite, email: champs.email };
      if (r.id && r.jeton) setDemande(suite);
      else terminer(suite);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setEnCours(false);
    }
  };

  /** Étape 2 : précisions facultatives, ajoutées à la demande existante. */
  const soumettreDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demande?.id || !demande.jeton || enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      const r = await poster<{ manquants?: string[] }>(
        `/api/pro/${demande.id}?j=${encodeURIComponent(demande.jeton)}`,
        detailsDe(champs),
        "Vos précisions ne sont pas parties. Réessayez, ou répondez simplement à l'e-mail reçu."
      );
      terminer({ ...demande, manquants: r.manquants ?? demande.manquants });
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setEnCours(false);
    }
  };

  useWebMCPTool<Partial<Champs> & { email: string; quantity: number; contraintes?: string }>({
    name: "request_pro_quote",
    description:
      "Envoie une demande de devis professionnel pour des barils personnalisés (logo, teinte RAL, volume). La proposition chiffrée part aussitôt par e-mail. Retrait à Longvic, clientèle de Côte-d'Or.",
    inputSchema: {
      type: "object",
      properties: {
        email: { type: "string", description: "Email où recevoir la proposition" },
        quantity: { type: "integer", minimum: 1, description: "Nombre de barils" },
        phone: { type: "string", description: "Téléphone" },
        company: { type: "string", description: "Société ou association" },
        name: { type: "string", description: "Nom du contact" },
        sector: { type: "string", enum: SECTEURS.map(([v]) => v) },
        usage: { type: "string", description: "Usage envisagé" },
        ral: { type: "string", description: "Référence RAL souhaitée" },
        logo: { type: "boolean", description: "Pose d'un logo ou de visuels souhaitée" },
        deadline: { type: "string", description: "Échéance du projet" },
        commune: { type: "string", description: "Commune du lieu à équiper" },
        contraintes: { type: "string", description: "Contraintes particulières" },
        message: { type: "string", description: "Précisions sur le projet" },
      },
      required: ["email", "quantity"],
    },
    execute: async ({ quantity, ...input }) => {
      try {
        const r = await envoyer({ ...input, quantity: Number(quantity) });
        return `Demande ${r.reference} enregistrée (${quantity} barils). La proposition part à ${input.email}.`;
      } catch (err) {
        return err instanceof Error ? err.message : "Erreur lors de l'envoi de la demande.";
      }
    },
  });

  if (recu) {
    return (
      <Confirmation
        ref={confirmation}
        recu={recu}
        onNouvelle={() => setRecu(null)}
      />
    );
  }

  const c = quantite ? chiffrerEntreprise(quantite) : null;
  const messageErreur = erreur && (
    <p role="alert" className="mb-4 border-l-4 border-red-600 bg-white px-4 py-3 text-sm text-red-800">
      {erreur}
    </p>
  );

  return (
    <form
      onSubmit={demande ? soumettreDetails : soumettreContact}
      className="bg-[#f7f8fb] border border-[#1e3a8a]/20 print:hidden"
    >
      {/* En-tête : le chiffrage suit la quantité, en direct. */}
      <div className="px-6 sm:px-8 py-6 border-b border-[#1e3a8a]/15 bg-white flex flex-wrap items-end justify-between gap-6">
        <div>
          <label htmlFor="quantity" className={etiquette}>
            Nombre de barils *
          </label>
          <input
            id="quantity"
            name="quantity"
            type="number"
            inputMode="numeric"
            min={1}
            max={999}
            required
            readOnly={!!demande}
            value={quantite ?? ""}
            onChange={(e) => {
              const v = Math.floor(Number(e.target.value));
              onQuantite(v >= 1 ? Math.min(v, 999) : null);
            }}
            className={`${champ} !w-32 text-2xl font-bebas-neue read-only:bg-[#f7f8fb]`}
          />
        </div>
        <p className="text-right text-[#0a1a3c]" aria-live="polite">
          {c?.type === "prix" && (
            <>
              <span className="block text-sm text-[#0a1a3c]/70">
                {quantite} × {formatEuros(c.unitaire)}
              </span>
              <span className="block font-bebas-neue text-4xl leading-none mt-1">{formatEuros(c.total)}</span>
            </>
          )}
          {c?.type === "devis" && <span className="font-bebas-neue text-4xl leading-none">Sur devis</span>}
          {c?.type === "standard" && (
            <span className="block max-w-56 text-sm text-[#0a1a3c]/75">
              Moins de 5 unités : tarif boutique. Nous répondons quand même à votre demande.
            </span>
          )}
        </p>
      </div>

      {!demande ? (
        <div className="p-6 sm:p-8 space-y-8">
          <Bloc titre="Où envoyer votre proposition ?">
            <Champ nom="email" label="Email *" type="email" v={champs.email} on={saisir} requis auto="email" max={254} />
            <Champ nom="phone" label="Téléphone" type="tel" v={champs.phone} on={saisir} auto="tel" aide="Facultatif" max={30} />
          </Bloc>

          <div aria-hidden style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
            <label htmlFor="site">Site</label>
            <input id="site" name="site" tabIndex={-1} autoComplete="off" value={champs.site} onChange={saisir} />
          </div>

          <div>
            {messageErreur}
            <CTAButton type="submit" disabled={enCours || !quantite} fullWidth className="!rounded-none" showArrow={false}>
              {enCours ? "Envoi en cours…" : "Recevoir ma proposition"}
            </CTAButton>
            <p className="mt-4 text-sm text-[#0a1a3c]/80">
              Proposition chiffrée par e-mail dans la minute. Sans engagement : rien n&apos;est fabriqué sans votre accord
              écrit.
            </p>
            <p className="mt-2 text-xs text-[#0a1a3c]/70">
              Vos informations servent uniquement à traiter votre demande. Elles ne sont ni revendues, ni utilisées pour
              de la prospection. Détail dans la{" "}
              <a href="/privacy" className="underline underline-offset-2">
                politique de confidentialité
              </a>
              .
            </p>
          </div>
        </div>
      ) : (
        <div className="p-6 sm:p-8 space-y-10">
          <div ref={etape2} tabIndex={-1} role="status" className="border-l-4 border-orange-500 bg-white px-5 py-4 focus:outline-none">
            <p className="font-medium text-[#0a1a3c]">
              C&apos;est parti : la proposition {demande.reference} arrive à {demande.email}.
            </p>
            <p className="mt-1 text-sm text-[#0a1a3c]/80">
              Deux minutes de plus pour l&apos;ajuster à votre projet ? Tout est facultatif.
            </p>
          </div>

          <Bloc titre="Vous">
            <Champ nom="name" label="Votre nom" v={champs.name} on={saisir} auto="name" max={100} />
            <Champ nom="company" label="Société ou association" v={champs.company} on={saisir} auto="organization" max={120} />
            <div>
              <label htmlFor="sector" className={etiquette}>
                Votre activité
              </label>
              <select id="sector" name="sector" value={champs.sector} onChange={saisir} className={`${champ} bp-select !pr-12`}>
                <option value="">Sélectionnez</option>
                {SECTEURS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <Champ nom="commune" label="Commune du lieu à équiper" v={champs.commune} on={saisir} aide="Dijon, Beaune, Longvic…" auto="address-level2" max={80} />
          </Bloc>

          <Bloc titre="Le projet">
            <Liste nom="usage" label="Usage envisagé" v={champs.usage} on={saisir} options={USAGES} />
            <Liste nom="deadline" label="Pour quand ?" v={champs.deadline} on={saisir} options={ECHEANCES} />
            <Champ nom="ral" label="Teinte souhaitée" v={champs.ral} on={saisir} aide="RAL 3020, ou votre code Pantone" max={60} />
            <label className="flex items-center gap-3 cursor-pointer border border-[#1e3a8a]/25 bg-white px-4 py-3 sm:self-end">
              <input type="checkbox" name="logo" checked={champs.logo} onChange={saisir} className="w-4 h-4 accent-orange-500" />
              <span className="text-sm text-[#0a1a3c]">Avec notre logo ou nos visuels</span>
            </label>
            <div className="sm:col-span-2">
              <label htmlFor="message" className={etiquette}>
                Parlez-nous du projet
              </label>
              <textarea
                id="message"
                name="message"
                rows={4}
                maxLength={3000}
                value={champs.message}
                onChange={saisir}
                placeholder="Le lieu, l'accès, intérieur ou extérieur, plusieurs teintes…"
                className={`${champ} resize-none`}
              />
            </div>
          </Bloc>

          <div>
            {messageErreur}
            <CTAButton type="submit" disabled={enCours} fullWidth className="!rounded-none" showArrow={false}>
              {enCours ? "Envoi en cours…" : "Envoyer ces précisions"}
            </CTAButton>
            <button
              type="button"
              onClick={() => terminer(demande)}
              className="mt-4 text-sm underline underline-offset-4 decoration-orange-500 decoration-2"
            >
              Passer cette étape
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

function Liste({
  nom,
  label,
  v,
  on,
  options,
}: {
  nom: string;
  label: string;
  v: string;
  on: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  options: string[];
}) {
  return (
    <div>
      <label htmlFor={nom} className={etiquette}>
        {label}
      </label>
      <select id={nom} name={nom} value={v} onChange={on} className={`${champ} bp-select !pr-12`}>
        <option value="">Sélectionnez</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}

function Bloc({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="font-bebas-neue text-2xl text-[#0a1a3c] mb-4">{titre}</legend>
      <div className="grid sm:grid-cols-2 gap-5">{children}</div>
    </fieldset>
  );
}

function Champ({
  nom,
  label,
  v,
  on,
  type = "text",
  requis,
  aide,
  auto,
  large,
  max,
}: {
  nom: string;
  label: string;
  v: string;
  on: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  requis?: boolean;
  aide?: string;
  auto?: string;
  large?: boolean;
  max?: number;
}) {
  return (
    <div className={large ? "sm:col-span-2" : undefined}>
      <label htmlFor={nom} className={etiquette}>
        {label}
      </label>
      <input
        id={nom}
        name={nom}
        type={type}
        required={requis}
        value={v}
        onChange={on}
        placeholder={aide}
        autoComplete={auto}
        maxLength={max}
        className={champ}
      />
    </div>
  );
}

function Confirmation({
  ref,
  recu,
  onNouvelle,
}: {
  ref: React.Ref<HTMLDivElement>;
  recu: Reponse & { quantite: number; email: string };
  onNouvelle: () => void;
}) {
  // Le serveur fait foi ; la grille locale ne sert que s'il n'a rien renvoyé.
  const c = recu.chiffrage ?? chiffrerEntreprise(recu.quantite);
  const manquants = recu.manquants ?? [];
  return (
    <div ref={ref} tabIndex={-1} className="bg-[#f7f3ec] text-[#0a1a3c] focus:outline-none" role="status">
      <div className="px-6 sm:px-10 py-8 border-b border-[#0a1a3c]/15 flex flex-wrap items-baseline justify-between gap-4">
        <h3 className="text-4xl leading-none">Demande enregistrée</h3>
        <p className="font-mono text-sm">{recu.reference}</p>
      </div>
      <dl className="px-6 sm:px-10 py-8 grid sm:grid-cols-3 gap-6 border-b border-[#0a1a3c]/15">
        <Ligne terme="Quantité" valeur={`${recu.quantite} baril${recu.quantite > 1 ? "s" : ""}`} />
        {c.type === "prix" ? (
          <>
            <Ligne terme="Prix unitaire" valeur={formatEuros(c.unitaire)} />
            <Ligne terme="Total indicatif" valeur={formatEuros(c.total)} />
          </>
        ) : (
          <Ligne terme="Prix" valeur={c.type === "devis" ? "Sur devis" : "Tarif boutique"} />
        )}
      </dl>
      <div className="px-6 sm:px-10 py-8 space-y-5">
        <p>
          La proposition part à <strong className="font-medium">{recu.email}</strong>. Rien n&apos;est commandé à ce
          stade : la fabrication ne démarre qu&apos;après votre accord écrit sur la proposition et sur le bon à tirer.
        </p>
        {manquants.length > 0 && (
          <div className="border-l-4 border-orange-500 bg-white px-5 py-4">
            <p className="font-medium">Pour avancer, il nous manque encore :</p>
            <ul className="mt-2 list-disc list-inside text-[#0a1a3c]/80">
              {manquants.map((m) => (
                <li key={m}>{LIBELLES[m] ?? m}</li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-[#0a1a3c]/75">
              Répondez à l&apos;e-mail reçu en rappelant la référence {recu.reference}.
            </p>
          </div>
        )}
        <p className="text-sm text-[#0a1a3c]/70">{MENTION_TVA}. Remise au retrait à Longvic, sur rendez-vous.</p>
        <button
          type="button"
          onClick={onNouvelle}
          className="text-sm underline underline-offset-4 decoration-orange-500 decoration-2 print:hidden"
        >
          Faire une autre demande
        </button>
      </div>
    </div>
  );
}

function Ligne({ terme, valeur }: { terme: string; valeur: string }) {
  return (
    <div>
      <dt className="text-sm text-[#0a1a3c]/70">{terme}</dt>
      <dd className="mt-1 font-bebas-neue text-3xl leading-none">{valeur}</dd>
    </div>
  );
}
