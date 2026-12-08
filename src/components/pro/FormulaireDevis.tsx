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
  company: "",
  name: "",
  email: "",
  phone: "",
  sector: "",
  usage: "",
  ral: "",
  logo: false,
  deadline: "",
  commune: "",
  contraintes: "",
  message: "",
  /** Pot de miel : invisible, doit rester vide. */
  site: "",
};
type Champs = typeof VIDE;

interface Reponse {
  reference: string;
  chiffrage?: Chiffrage | null;
  manquants?: string[];
}

const SECTEURS: [string, string][] = [
  ["concession", "Concession auto · moto"],
  ["garage", "Garage · Atelier"],
  ["restauration", "Bar · Restaurant · Hôtel"],
  ["retail", "Commerce · Showroom"],
  ["evenementiel", "Événementiel · Salon"],
  ["sport", "Salle de sport"],
  ["bureau", "Bureau · Coworking"],
  ["agence", "Agence créative"],
  ["autre", "Autre"],
];

const USAGES = [
  "Décor d'accueil ou de salle",
  "Signalétique et identité visuelle",
  "Décor d'événement ou de stand",
  "Vitrine de commerce",
  "Objet promotionnel",
  "À définir ensemble",
];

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

async function envoyer(donnees: Champs & { quantity: number; ouvertLe?: number }): Promise<Reponse> {
  const res = await fetch("/api/pro", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(donnees),
  });
  const corps = await res.json().catch(() => null);
  if (!res.ok || !corps?.reference) {
    throw new Error(
      typeof corps?.erreur === "string"
        ? corps.erreur
        : "Votre demande n'est pas partie. Réessayez dans un instant, ou écrivez à contact@monbaril.fr."
    );
  }
  return corps as Reponse;
}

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
  const [recu, setRecu] = useState<(Reponse & { quantite: number; email: string }) | null>(null);
  const confirmation = useRef<HTMLDivElement>(null);
  // Un humain ne remplit pas ce formulaire en 3 s : le serveur écarte les envois plus rapides.
  const ouvertLe = useRef(0);
  useEffect(() => {
    ouvertLe.current = Date.now();
  }, []);

  useEffect(() => {
    if (recu) confirmation.current?.focus();
  }, [recu]);

  const saisir = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    setChamps((p) => ({
      ...p,
      [name]: type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quantite || enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      const r = await envoyer({ ...champs, quantity: quantite, ouvertLe: ouvertLe.current });
      setRecu({ ...r, quantite, email: champs.email });
      setChamps(VIDE);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setEnCours(false);
    }
  };

  useWebMCPTool<Partial<Champs> & { company: string; name: string; email: string; sector: string; quantity: number }>({
    name: "request_pro_quote",
    description:
      "Envoie une demande de devis professionnel pour des barils personnalisés (logo, teinte RAL, volume). Retrait à Longvic, clientèle de Côte-d'Or.",
    inputSchema: {
      type: "object",
      properties: {
        company: { type: "string", description: "Nom de la société" },
        name: { type: "string", description: "Nom du contact" },
        email: { type: "string", description: "Email professionnel" },
        phone: { type: "string", description: "Téléphone" },
        sector: { type: "string", enum: SECTEURS.map(([v]) => v) },
        quantity: { type: "integer", minimum: 1, description: "Nombre de barils" },
        usage: { type: "string", description: "Usage envisagé" },
        ral: { type: "string", description: "Référence RAL souhaitée" },
        logo: { type: "boolean", description: "Pose d'un logo ou de visuels souhaitée" },
        deadline: { type: "string", description: "Échéance du projet" },
        commune: { type: "string", description: "Commune du lieu à équiper" },
        contraintes: { type: "string", description: "Contraintes particulières" },
        message: { type: "string", description: "Précisions sur le projet" },
      },
      required: ["company", "name", "email", "sector", "quantity"],
    },
    execute: async ({ quantity, ...input }) => {
      try {
        const r = await envoyer({ ...VIDE, ...input, quantity: Number(quantity) });
        return `Demande ${r.reference} enregistrée pour ${input.company} (${quantity} barils).`;
      } catch (err) {
        return err instanceof Error ? err.message : `Erreur lors de l'envoi de la demande de ${input.company}.`;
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

  return (
    <form onSubmit={soumettre} className="bg-[#f7f8fb] border border-[#1e3a8a]/20 print:hidden">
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
            value={quantite ?? ""}
            onChange={(e) => {
              const v = Math.floor(Number(e.target.value));
              onQuantite(v >= 1 ? Math.min(v, 999) : null);
            }}
            className={`${champ} !w-32 text-2xl font-bebas-neue`}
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

      <div className="p-6 sm:p-8 space-y-10">
        <Bloc titre="Vous">
          <Champ nom="company" label="Société *" v={champs.company} on={saisir} requis auto="organization" />
          <Champ nom="name" label="Votre nom *" v={champs.name} on={saisir} requis auto="name" />
          <Champ nom="email" label="Email professionnel *" type="email" v={champs.email} on={saisir} requis auto="email" />
          <Champ nom="phone" label="Téléphone" type="tel" v={champs.phone} on={saisir} auto="tel" />
          <div>
            <label htmlFor="sector" className={etiquette}>
              Votre activité *
            </label>
            <select id="sector" name="sector" required value={champs.sector} onChange={saisir} className={`${champ} bp-select !pr-12`}>
              <option value="">Sélectionnez</option>
              {SECTEURS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <Champ nom="commune" label="Commune du lieu à équiper" v={champs.commune} on={saisir} aide="Dijon, Beaune, Longvic…" auto="address-level2" />
        </Bloc>

        <Bloc titre="Le lot">
          <div>
            <label htmlFor="usage" className={etiquette}>
              Usage envisagé
            </label>
            <select id="usage" name="usage" value={champs.usage} onChange={saisir} className={`${champ} bp-select !pr-12`}>
              <option value="">Sélectionnez</option>
              {USAGES.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <Champ nom="ral" label="Teinte souhaitée" v={champs.ral} on={saisir} aide="RAL 3020, ou votre code Pantone" />
          <Champ nom="deadline" label="Échéance" v={champs.deadline} on={saisir} aide="Salon en mars, ouverture en juin…" />
          <label className="flex items-center gap-3 cursor-pointer border border-[#1e3a8a]/25 bg-white px-4 py-3 sm:self-end">
            <input type="checkbox" name="logo" checked={champs.logo} onChange={saisir} className="w-4 h-4 accent-orange-500" />
            <span className="text-sm text-[#0a1a3c]">Avec notre logo ou nos visuels</span>
          </label>
        </Bloc>

        <Bloc titre="Le projet">
          <Champ nom="contraintes" label="Contraintes particulières" v={champs.contraintes} on={saisir} aide="Accès, étage, intérieur ou extérieur, plusieurs teintes…" large />
          <div className="sm:col-span-2">
            <label htmlFor="message" className={etiquette}>
              Autre précision
            </label>
            <textarea id="message" name="message" rows={4} value={champs.message} onChange={saisir} className={`${champ} resize-none`} />
          </div>
        </Bloc>

        <div aria-hidden style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
          <label htmlFor="site">Site</label>
          <input id="site" name="site" tabIndex={-1} autoComplete="off" value={champs.site} onChange={saisir} />
        </div>

        <div>
          {erreur && (
            <p role="alert" className="mb-4 border-l-4 border-red-600 bg-white px-4 py-3 text-sm text-red-800">
              {erreur}
            </p>
          )}
          <CTAButton type="submit" disabled={enCours} fullWidth className="!rounded-none" showArrow={false}>
            {enCours ? "Envoi en cours…" : "Recevoir ma proposition"}
          </CTAButton>
          <p className="mt-4 text-xs text-[#0a1a3c]/70">
            Vos informations servent uniquement à traiter votre demande. Elles ne sont ni revendues, ni utilisées pour
            de la prospection. Détail dans la{" "}
            <a href="/privacy" className="underline underline-offset-2">
              politique de confidentialité
            </a>
            .
          </p>
        </div>
      </div>
    </form>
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
