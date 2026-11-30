import Image from "next/image";
import CTAButton from "@/components/ui/CTAButton";
import Footer from "@/components/sections/Footer";
import BarilBlueprint from "@/components/pro/BarilBlueprint";
import Repere from "@/components/pro/Repere";
import { BoutonImprimer, Devis, EspaceEntreprise, Packs } from "@/components/pro/EspaceEntreprise";
import { HammerIcon, CustomIcon, MedalIcon } from "@/components/icons/icons";
import { FUT, ZONES, ZONE_IDS, hauteurZone } from "@/lib/offre/produit";
import { REMISE } from "@/lib/offre/territoire";
import {
  MENTION_TVA,
  PALIERS_ENTREPRISE,
  PRIX_UNITAIRE,
  QUANTITE_MIN_ENTREPRISE,
  chiffrerEntreprise,
  formatEuros,
} from "@/lib/offre/tarif";

const prixMini = Math.min(...PALIERS_ENTREPRISE.flatMap((p) => (p.unitaire === null ? [] : [p.unitaire])));

/**
 * Démonstrations sectorielles (§43). Enseignes fictives, mots génériques,
 * graphismes dessinés pour l'occasion : chaque image porte la mention à
 * l'écran. Ne jamais y mettre la marque d'un prospect sans son accord.
 */
const DEMOS = [
  {
    image: "/images/pro/demos/garage.webp",
    titre: "Concessions, garages, ateliers",
    texte:
      "Un numéro, un damier, la couleur de la maison. Le fût vient du même monde que les machines : il tient le hall sans qu'on ait à l'expliquer.",
    alt: "Trois barils rouges et noirs marqués du mot « Garage », sur un sol à damier. Enseigne fictive, rendu 3D.",
    place: "lg:col-span-7",
  },
  {
    image: "/images/pro/demos/bar.webp",
    titre: "Bars, restaurants, hôtels",
    texte:
      "Deux teintes reprises de la salle, un motif d'affiche. Une présence à l'entrée, près du comptoir ou dans le lobby.",
    alt: "Deux barils vert et crème marqués du mot « Comptoir », devant un mur vert. Enseigne fictive, rendu 3D.",
    place: "lg:col-span-5",
  },
  {
    image: "/images/pro/demos/sport.webp",
    titre: "Salles de sport, coworkings",
    texte: "Jaune franc, gris anthracite, signes graphiques lisibles depuis l'autre bout de l'espace.",
    alt: "Trois barils jaunes et gris marqués « La salle ». Enseigne fictive, rendu 3D.",
    place: "lg:col-span-5",
  },
  {
    image: "/images/pro/demos/evenement.webp",
    titre: "Événements, salons, commerces",
    texte:
      "Une série identique pour baliser un lieu : accueil, scène, parcours. Elle ressort l'année suivante.",
    alt: "Quatre barils roses et bleus marqués « Scène », sur une estrade. Enseigne fictive, rendu 3D.",
    place: "lg:col-span-7",
  },
];

const ARGUMENTS = [
  {
    icon: CustomIcon,
    title: "Votre teinte, vos visuels",
    text: "Une référence RAL pour le fût, trois bandes entre les nervures pour votre logo et vos graphismes. Vous fournissez les fichiers.",
  },
  {
    icon: MedalIcon,
    title: "Un lot homogène",
    text: "Même teinte, même finition, mêmes visuels pour tout le lot. Plusieurs versions dans une même commande ? Nous les chiffrons à part.",
  },
  {
    icon: HammerIcon,
    title: "De la matière, pas du carton",
    text: `Un vrai fût d'acier, tôle de ${FUT.epaisseurTole} mm, thermolaqué au four. ${FUT.hauteur} mm de haut : on le voit avant de lire ce qui est écrit dessus.`,
  },
];

const STEPS = [
  {
    n: "1",
    title: "Vous choisissez la quantité",
    text: "Le prix s'affiche tout de suite. Le formulaire prend deux minutes ; cinq champs seulement sont obligatoires.",
  },
  {
    n: "2",
    title: "Vous recevez la proposition",
    text: "Elle arrive par e-mail, avec sa référence, le chiffrage et la liste de ce qui manque éventuellement.",
  },
  {
    n: "3",
    title: "Vous validez le bon à tirer",
    text: "Teinte et placement des visuels vous sont soumis. Rien n'est fabriqué sans votre accord écrit.",
  },
  {
    n: "4",
    title: "Vous retirez à Longvic",
    text: "Fabrication à la commande, puis enlèvement sur rendez-vous, en périphérie de Dijon.",
  },
];

const CONDITIONS: [string, string][] = [
  [
    "Tarif",
    `Dégressif dès ${QUANTITE_MIN_ENTREPRISE} unités, à partir de ${formatEuros(prixMini)} l'unité. En dessous, tarif boutique (${formatEuros(PRIX_UNITAIRE.monochrome)} en Monochrome, ${formatEuros(PRIX_UNITAIRE.custom)} en Custom).`,
  ],
  ["Taxe", `Prix nets. ${MENTION_TVA} : aucune TVA n'est facturée, donc aucune n'est récupérable.`],
  [
    "Compris",
    "Le fût préparé et thermolaqué dans une teinte RAL, la pose de vos visuels sur les bandes prévues, le bon à tirer.",
  ],
  [
    "Non compris",
    "La création d'un logo ou d'une illustration, le transport, toute demande hors des bandes ou hors nuancier RAL.",
  ],
  ["Territoire", "Entreprises de Côte-d'Or pendant cette première phase."],
  ["Remise", `${REMISE.retrait.lieu}. Retrait gratuit, sur rendez-vous. La livraison locale n'est pas encore ouverte.`],
  ["Délai", "7 à 10 jours ouvrés de fabrication, à titre indicatif, pour un petit lot. Le calendrier est précisé dans la proposition."],
  ["Règlement", "Modalités indiquées dans la proposition. Facture au nom de votre société."],
];

const FAQ_PRO: [string, string][] = [
  [
    "Y a-t-il un minimum de commande ?",
    "Non. Le tarif Entreprise démarre à 5 unités ; en dessous, vous commandez au tarif boutique. Une pièce Custom permet de juger le rendu avant d'engager un lot.",
  ],
  [
    "Sous quel format envoyer notre logo ?",
    "Un fichier vectoriel (SVG, AI, EPS, PDF) donne le meilleur résultat. Un PNG haute définition sur fond transparent convient aussi. Envoyez-le en réponse à la proposition, une fois la demande enregistrée.",
  ],
  [
    "Pouvez-vous reproduire notre couleur de marque ?",
    "Si votre charte donne une référence RAL, c'est cette référence qui est commandée. Si elle est en Pantone, HEX ou CMJN, nous cherchons le RAL le plus proche et vous le soumettons avant fabrication.",
  ],
  [
    "Comment sont posés les visuels ?",
    "Ils sont appliqués sur le fût thermolaqué, dans les trois bandes lisses situées entre les nervures. Chaque placement passe par un bon à tirer.",
  ],
  [
    "Quels sont les délais ?",
    "Comptez 7 à 10 jours ouvrés de fabrication pour un petit lot, à titre indicatif ; davantage au-delà. Donnez-nous votre échéance : nous vous dirons si elle est tenable avant que vous ne commandiez.",
  ],
  [
    "Livrez-vous ?",
    "Pas encore. Les lots se retirent à Longvic, sur rendez-vous. Nous ouvrirons la livraison locale quand son prix et ses créneaux seront fixés.",
  ],
  [
    "Peut-on les installer dehors ou y poser quelque chose ?",
    "Le baril est vendu comme objet de décoration. Nous n'avons pas validé d'usage en extérieur permanent, ni de charge, ni d'emploi comme mobilier : décrivez votre projet et nous vous répondrons franchement.",
  ],
];

export default function ProPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Barils personnalisés pour entreprises",
    serviceType: "Barils décoratifs thermolaqués personnalisés, en lot",
    url: "https://www.monbaril.fr/pro",
    provider: { "@id": "https://www.monbaril.fr/#organization" },
    areaServed: { "@type": "AdministrativeArea", name: "Côte-d'Or" },
    offers: PALIERS_ENTREPRISE.filter((p) => p.unitaire !== null).map((p) => ({
      "@type": "Offer",
      name: p.max ? `De ${p.min} à ${p.max} unités` : `${p.min} unités et plus`,
      priceCurrency: "EUR",
      price: (p.unitaire! / 100).toFixed(2),
      eligibleQuantity: { "@type": "QuantitativeValue", minValue: p.min, ...(p.max ? { maxValue: p.max } : {}) },
    })),
  };
  const dix = chiffrerEntreprise(10);

  return (
    <EspaceEntreprise>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="min-h-screen page-pro">
        {/* En-tête imprimé : la page sert de support remis en main propre. */}
        <div className="hidden print:flex justify-between items-baseline border-b border-black pb-2 mb-4 text-sm">
          <strong>MonBaril™ — Offre Entreprise</strong>
          <span>monbaril.fr/pro · contact@monbaril.fr · 07 70 59 36 04</span>
        </div>

        {/* ── Hero : la planche de dessin ─────────────────────────── */}
        <section className="relative bp-blue bp-grid text-white overflow-hidden print:bg-none">
          <div className="relative max-w-[95%] mx-auto px-6 lg:px-10 py-16 lg:py-20 print:p-0">
            <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-14 items-center">
              <div>
                <h1 className="text-[3.4rem] sm:text-7xl lg:text-8xl font-bold mb-7 leading-[0.92] print:text-4xl print:text-black">
                  Votre couleur,
                  <br />
                  votre logo,
                  <br />
                  <span className="text-orange-500">en série.</span>
                </h1>
                <p className="text-lg lg:text-xl text-blue-100/80 leading-relaxed mb-9 max-w-xl print:text-black print:mb-3 print:text-base">
                  Des fûts d&apos;acier de 200&nbsp;L thermolaqués à votre teinte
                  RAL, habillés de vos visuels. Dès {QUANTITE_MIN_ENTREPRISE}{" "}
                  pièces, à partir de {formatEuros(prixMini)} l&apos;unité, pour
                  les entreprises de Côte-d&apos;Or.
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center gap-4 print:hidden">
                  <CTAButton href="#packs" className="!rounded-none">
                    Voir les packs
                  </CTAButton>
                  <CTAButton
                    href="#devis"
                    variant="secondary"
                    showArrow={false}
                    className="!rounded-none !bg-white !text-[#0a1a3c] hover:!bg-blue-50"
                  >
                    Demander une proposition
                  </CTAButton>
                </div>

                {/* Cartouche : les constantes du produit, comme en bas d'un plan. */}
                <dl className="mt-12 grid grid-cols-2 sm:grid-cols-4 border-t border-l border-white/50 max-w-2xl print:mt-3 print:border-gray-400">
                  {[
                    ["Contenance", `${FUT.volumeL} L`],
                    ["Hauteur", `${FUT.hauteur} mm`],
                    ["Diamètre", `${FUT.diametre} mm`],
                    ["Poids", `≈ ${FUT.masseKg} kg`],
                  ].map(([k, v]) => (
                    <div key={k} className="border-r border-b border-white/50 px-4 py-3 print:border-gray-400">
                      <dt className="text-xs text-blue-200/75 print:text-gray-700">{k}</dt>
                      <dd className="text-white mt-1 font-mono text-sm print:text-black">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="hidden lg:flex justify-center print:hidden">
                <BarilBlueprint className="h-[620px] w-auto text-blue-200/85" />
              </div>
            </div>
          </div>
        </section>

        {/* ── Packs ───────────────────────────────────────────────── */}
        <section id="packs" className="bp-blue bp-grid pt-6 pb-20 lg:pb-24 scroll-mt-16 print:bg-none print:py-4">
          <div className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-10 print:px-0">
            <div className="pt-14 border-t border-white/10 print:pt-0 print:border-0">
              <Repere
                indice="01 — PACKS"
                titre="Plus le lot grandit, plus l'unité baisse"
                chapo="Le prix unitaire suit la quantité. Jusqu'à 49 barils, le total est connu avant de nous écrire."
                sombre
              />
            </div>
            <Packs />
          </div>
        </section>

        {/* ── Propositions visuelles ──────────────────────────────── */}
        <section className="bp-paper bp-grid py-20 lg:py-24 print:py-4 print:bg-none">
          <div className="max-w-[95%] mx-auto px-6 lg:px-10 print:px-0">
            <Repere
              indice="02 — PROPOSITIONS VISUELLES"
              titre="À quoi ressemblerait votre lieu"
              chapo="Quatre mises en scène dessinées sur le modèle 3D du baril. Les enseignes n'existent pas : elles montrent ce que les trois bandes permettent."
            />
            <div className="grid lg:grid-cols-12 gap-x-6 gap-y-14 print:grid-cols-2 print:gap-4">
              {DEMOS.map((d) => (
                <figure key={d.titre} className={`${d.place} print:col-span-1 break-inside-avoid`}>
                  <div className="relative aspect-[4/3] lg:aspect-auto lg:h-[30rem] print:aspect-auto print:h-44 overflow-hidden bg-[#e6e8ef]">
                    <Image
                      src={d.image}
                      alt={d.alt}
                      fill
                      sizes="(max-width: 1024px) 95vw, 55vw"
                      className="object-cover object-[50%_70%]"
                    />
                  </div>
                  <p className="bg-[#0a1a3c] text-white text-xs px-4 py-2 print:text-black print:bg-white">
                    Proposition visuelle non contractuelle · enseigne fictive
                  </p>
                  <figcaption className="mt-5 print:mt-1">
                    <h3 className="text-3xl text-[#0a1a3c] leading-none print:text-lg">{d.titre}</h3>
                    <p className="mt-3 text-[#0a1a3c]/75 max-w-prose print:hidden">{d.texte}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* ── Personnalisation ────────────────────────────────────── */}
        <section className="bp-paper py-20 lg:py-24 border-t border-[#1e3a8a]/10 print:py-4">
          <div className="max-w-[95%] mx-auto px-6 lg:px-10 print:px-0">
            <Repere
              indice="03 — PERSONNALISATION"
              titre="Ce que vous pouvez décider"
            />
            <div className="grid md:grid-cols-3 border-t border-l border-dashed border-[#1e3a8a]/30">
              {ARGUMENTS.map(({ icon: Icon, title, text }) => (
                <div key={title} className="border-r border-b border-dashed border-[#1e3a8a]/30 p-7 lg:p-9 print:p-3">
                  <Icon className="w-7 h-7 text-orange-500 mb-6 print:hidden" />
                  <h3 className="text-2xl text-[#0a1a3c] mb-3">{title}</h3>
                  <p className="text-[#0a1a3c]/75 leading-relaxed">{text}</p>
                </div>
              ))}
            </div>
            <div className="mt-10 overflow-x-auto">
              <table className="w-full max-w-2xl text-left text-[#0a1a3c]">
                <caption className="text-left text-[#0a1a3c]/75 pb-3">
                  Surfaces disponibles pour vos visuels, centrées sur la face avant
                </caption>
                <tbody>
                  {ZONE_IDS.map((id) => (
                    <tr key={id} className="border-t border-[#1e3a8a]/15 last:border-b">
                      <th scope="row" className="py-3 pr-6 font-normal">
                        {ZONES[id].label}
                      </th>
                      <td className="py-3 font-mono text-sm whitespace-nowrap">
                        {ZONES[id].largeur} × {hauteurZone(id)} mm
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ── Déroulé ─────────────────────────────────────────────── */}
        <section className="bp-paper py-20 lg:py-24 border-t border-[#1e3a8a]/10 print:py-4">
          <div className="max-w-[95%] mx-auto px-6 lg:px-10 print:px-0">
            <Repere indice="04 — DÉROULÉ" titre="De votre fichier au lot prêt à partir" />
            <ol className="relative grid sm:grid-cols-2 lg:grid-cols-4 gap-10 print:grid-cols-4 print:gap-3">
              {/* Filet de liaison entre les étapes, comme une ligne de cote. */}
              <span
                aria-hidden
                className="hidden lg:block absolute left-0 right-0 top-7 h-px border-t border-dashed border-[#1e3a8a]/25"
              />
              {STEPS.map((step) => (
                <li key={step.n} className="relative">
                  <div className="relative z-10 w-14 h-14 flex items-center justify-center border border-[#1e3a8a]/30 bg-[#f7f8fb] rounded-full font-bebas-neue text-2xl text-[#0a1a3c] mb-6 print:hidden">
                    {step.n}
                  </div>
                  <h3 className="text-2xl text-[#0a1a3c] mb-3 leading-none print:text-lg">{step.title}</h3>
                  <p className="text-[#0a1a3c]/75 leading-relaxed">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Conditions ──────────────────────────────────────────── */}
        <section className="bp-paper py-20 lg:py-24 border-t border-[#1e3a8a]/10 print:py-4">
          <div className="max-w-[95%] mx-auto px-6 lg:px-10 print:px-0">
            <Repere indice="05 — CONDITIONS" titre="Les conditions, sans astérisque" />
            <dl className="grid lg:grid-cols-2 lg:gap-x-16 text-[#0a1a3c]">
              {CONDITIONS.map(([t, d]) => (
                <div
                  key={t}
                  className="grid sm:grid-cols-[8.5rem_1fr] gap-1 sm:gap-6 py-4 border-t border-[#1e3a8a]/15 break-inside-avoid print:py-1.5"
                >
                  <dt className="font-medium">{t}</dt>
                  <dd className="text-[#0a1a3c]/80">{d}</dd>
                </div>
              ))}
            </dl>
            <BoutonImprimer className="mt-8 text-sm text-[#0a1a3c] underline underline-offset-4 decoration-orange-500 decoration-2 hover:text-orange-600 print:hidden" />
          </div>
        </section>

        {/* ── Devis ───────────────────────────────────────────────── */}
        <section id="devis" className="bp-blue bp-grid py-20 lg:py-24 scroll-mt-16 print:hidden">
          <div className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-10">
            <div className="grid lg:grid-cols-[1fr_1.4fr] gap-10 lg:gap-16 items-start">
              <div className="lg:sticky lg:top-28">
                <Repere
                  indice="06 — DEVIS"
                  titre="Demandez votre proposition"
                  chapo={
                    dix.type === "prix"
                      ? `Elle vous parvient par e-mail, référencée et chiffrée. Pour mémoire : 10 barils, ${formatEuros(dix.total)}.`
                      : "Elle vous parvient par e-mail, référencée et chiffrée."
                  }
                  sombre
                />
                <div className="space-y-4 text-blue-100/75">
                  <p>
                    Inutile de joindre votre logo maintenant : vous
                    l&apos;enverrez en répondant à la proposition.
                  </p>
                  <p>
                    Vous préférez écrire&nbsp;?{" "}
                    <a href="mailto:contact@monbaril.fr" className="text-orange-400 hover:underline">
                      contact@monbaril.fr
                    </a>
                  </p>
                </div>
              </div>
              <Devis />
            </div>
          </div>
        </section>

        {/* ── FAQ ─────────────────────────────────────────────────── */}
        <section className="bp-paper py-20 lg:py-24 print:hidden">
          <div className="max-w-4xl mx-auto px-6 lg:px-10">
            <Repere indice="07 — QUESTIONS" titre="Ce qu'on nous demande" />
            <div className="border-t border-[#1e3a8a]/15">
              {FAQ_PRO.map(([q, r]) => (
                <details key={q} className="group border-b border-[#1e3a8a]/15">
                  <summary className="py-5 flex items-center justify-between gap-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                    <h3 className="font-space-grotesk text-base text-[#0a1a3c] group-hover:text-orange-600 transition-colors">
                      {q}
                    </h3>
                    <span
                      aria-hidden
                      className="shrink-0 text-orange-500 text-2xl leading-none transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="pb-6 pr-10 text-[#0a1a3c]/75 leading-relaxed">{r}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <div className="print:hidden">
          <Footer />
        </div>
      </div>
    </EspaceEntreprise>
  );
}
