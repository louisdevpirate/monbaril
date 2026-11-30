import type { Metadata } from "next";
import Image from "next/image";
import Footer from "@/components/sections/Footer";
import { LienFin, LienPlein } from "@/components/offres/QuatreOffres";
import {
  CONDITIONS_COMMUNES,
  FICHE_COMMUNE,
  FilAriane,
  ListeFaits,
  filArianeJsonLd,
} from "@/components/offres/FaitsCommuns";
import { DPI_CONSEILLE, DPI_MIN, FUT, ZONES, ZONE_IDS, hauteurZone } from "@/lib/offre/produit";
import { PRIX_UNITAIRE, formatEuros } from "@/lib/offre/tarif";

const URL_PAGE = "https://www.monbaril.fr/custom";
const prix = formatEuros(PRIX_UNITAIRE.custom);
const description = `Votre baril personnalisé en ligne : teinte RAL au choix, vos visuels sur trois bandes, aperçu 3D avant commande. ${prix}, retrait gratuit à Longvic.`;

export const metadata: Metadata = {
  title: "Baril Custom : vos visuels sur un fût 200 L",
  description,
  alternates: { canonical: "/custom" },
  openGraph: {
    title: "Baril Custom — MonBaril™",
    description,
    url: URL_PAGE,
    images: ["/images/og-default.jpg"],
    type: "website",
  },
};

const COMPRIS = [
  "Le fût d'acier préparé et thermolaqué, dans la teinte RAL et la finition choisies",
  "Jusqu'à trois visuels, un par bande, que vous importez vous-même",
  "Leur impression et leur pose sur le baril",
  "Le contrôle de vos fichiers, et un bon à tirer si la définition est juste",
  "Le retrait à Longvic, sur rendez-vous",
];
const NON_COMPRIS = [
  "La création ou la retouche d'un logo, d'une illustration ou d'une photo",
  "Les visuels en dehors des trois bandes, sur le dessus ou au dos",
  "Les fichiers dont vous ne détenez pas les droits",
  "La livraison, qui n'est pas encore ouverte",
];

const ETAPES: [string, string][] = [
  ["Choisissez la teinte", "Le nuancier RAL Classic et les finitions s'appliquent en direct sur le modèle 3D."],
  ["Importez vos images", "Une par bande. Vous les placez, les redimensionnez, les tournez ; les limites de pose s'affichent."],
  ["Regardez autour", "Le baril tourne sous tous ses angles. L'écran reste une approximation : le code RAL fait foi."],
  ["Commandez", "Le prix ne bouge pas selon le nombre de visuels. Le paiement se fait en ligne."],
];

const FAQ: [string, string][] = [
  [
    "Quels fichiers puis-je importer ?",
    `PNG, JPEG ou WebP, 4 Mo maximum par fichier. À la taille posée, visez ${DPI_CONSEILLE} points par pouce ou davantage. En dessous de ${DPI_MIN}, le configurateur refuse le visuel ; entre les deux, nous vous envoyons un bon à tirer avant de lancer la fabrication.`,
  ],
  [
    "Pouvez-vous dessiner le visuel pour moi ?",
    "Non, la création graphique n'est pas comprise dans l'offre Custom. Vous importez un fichier terminé.",
  ],
  [
    "Puis-je utiliser n'importe quelle image ?",
    "Seulement celles dont vous détenez les droits : vos photos, vos dessins, votre logo. Nous refusons les marques, personnages et œuvres d'autrui sans autorisation.",
  ],
  [
    "Puis-je me rétracter ?",
    "Un baril Custom est confectionné selon vos spécifications : la loi exclut le droit de rétractation dans ce cas. Les garanties légales, elles, s'appliquent pleinement. Les détails sont dans nos conditions générales de vente.",
  ],
];

export default function CustomPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        "@id": `${URL_PAGE}#produit`,
        name: "Baril Custom",
        description,
        image: "https://www.monbaril.fr/images/offres/custom.webp",
        brand: { "@type": "Brand", name: "MonBaril" },
        material: "Acier thermolaqué",
        height: { "@type": "QuantitativeValue", value: FUT.hauteur, unitCode: "MMT" },
        width: { "@type": "QuantitativeValue", value: FUT.diametre, unitCode: "MMT" },
        weight: { "@type": "QuantitativeValue", value: FUT.masseKg, unitCode: "KGM" },
        offers: {
          "@type": "Offer",
          url: URL_PAGE,
          priceCurrency: "EUR",
          price: (PRIX_UNITAIRE.custom / 100).toFixed(2),
          availability: "https://schema.org/MadeToOrder",
          seller: { "@id": "https://www.monbaril.fr/#organization" },
          areaServed: { "@type": "AdministrativeArea", name: "Côte-d'Or" },
          availableDeliveryMethod: "https://schema.org/OnSitePickup",
        },
      },
      filArianeJsonLd("Custom", URL_PAGE),
    ],
  };

  return (
    <div className="min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* ── Ouverture ─────────────────────────────────────────── */}
      <section className="bg-[#f5f0ea] overflow-hidden">
        <div className="max-w-[95%] mx-auto px-6 lg:px-10 pt-6 text-gray-700">
          <FilAriane courant="Custom" />
        </div>
        <div className="max-w-[95%] mx-auto px-6 lg:px-10 grid lg:grid-cols-[1.05fr_1fr] items-center gap-x-10">
          <div className="pt-10 lg:py-20">
            <h1 className="uppercase text-gray-900 tracking-tight leading-[0.86]" style={{ fontSize: "clamp(4.2rem, 11vw, 9.5rem)" }}>
              À vous de
              <br />
              <span className="text-orange-500">signer.</span>
            </h1>
            <p className="mt-7 text-lg text-gray-700 max-w-md leading-relaxed">
              Baril Custom : votre teinte RAL, vos images sur trois bandes. Vous
              composez en ligne et vous voyez l&apos;objet avant de commander.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
              <span className="font-bebas-neue text-6xl leading-none text-gray-900">{prix}</span>
              <LienPlein href="/configurateur?offre=custom">Composer mon Custom</LienPlein>
            </div>
            <p className="mt-5 text-sm text-gray-600">Retrait gratuit à Longvic, sur rendez-vous. Côte-d&apos;Or uniquement.</p>
          </div>
          <Image
            src="/images/offres/custom.webp"
            alt="Baril Custom crème : un paysage sur la bande haute, les mots « Votre visuel » au centre, un motif en bas. Rendu du modèle 3D, visuels d'exemple."
            width={1000}
            height={1250}
            priority
            sizes="(max-width: 1024px) 90vw, 45vw"
            className="mx-auto w-full max-w-[34rem] lg:max-h-[46rem] lg:w-auto"
          />
        </div>
      </section>

      {/* ── Trois bandes ──────────────────────────────────────── */}
      <section className="max-w-[95%] mx-auto px-6 lg:px-10 py-20 lg:py-28 grid lg:grid-cols-[1fr_1.1fr] gap-12 lg:gap-20 items-center">
        <PlanBandes />
        <div>
          <h2 className="text-5xl md:text-7xl uppercase tracking-tight text-gray-900 leading-[0.9]">Trois bandes à remplir</h2>
          <p className="mt-6 text-gray-700 text-lg leading-relaxed max-w-prose">
            Deux nervures coupent le fût en trois surfaces lisses. C&apos;est là
            que vos visuels sont appliqués, face avant, avec une marge de
            sécurité au bord de chaque nervure.
          </p>
          <dl className="mt-8 border-b border-gray-300 max-w-lg">
            {ZONE_IDS.map((id) => (
              <div key={id} className="flex items-baseline justify-between gap-6 py-4 border-t border-gray-300">
                <dt className="font-bebas-neue text-2xl text-gray-900 leading-none">{ZONES[id].label}</dt>
                <dd className="text-gray-700 tabular-nums">
                  {ZONES[id].largeur} × {hauteurZone(id)} mm
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-sm text-gray-600 max-w-lg">
            Largeurs mesurées en suivant la courbe, centrées sur la face avant.
          </p>
        </div>
      </section>

      {/* ── Déroulé ───────────────────────────────────────────── */}
      <section className="bg-[#1e1e1e] text-white">
        <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-20 lg:py-24">
          <h2 className="text-5xl md:text-7xl uppercase tracking-tight leading-[0.9]">De l&apos;image au baril</h2>
          <ol className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-10">
            {ETAPES.map(([t, d], i) => (
              <li key={t}>
                <span className="font-bebas-neue text-5xl text-orange-500 leading-none">{i + 1}</span>
                <h3 className="mt-4 text-3xl leading-none">{t}</h3>
                <p className="mt-3 text-white/75 leading-relaxed">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Compris / non compris ─────────────────────────────── */}
      <section className="max-w-[95%] mx-auto px-6 lg:px-10 py-20 lg:py-28 grid lg:grid-cols-2 gap-14 lg:gap-20">
        <div>
          <h2 className="text-5xl uppercase tracking-tight text-gray-900 leading-none">Compris dans {prix}</h2>
          <ul className="mt-7 space-y-4 text-gray-800 leading-relaxed">
            {COMPRIS.map((l) => (
              <li key={l} className="flex gap-4">
                <span aria-hidden className="mt-2 w-3 h-3 rounded-full bg-orange-500 shrink-0" />
                {l}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-5xl uppercase tracking-tight text-gray-900 leading-none">Pas compris</h2>
          <ul className="mt-7 space-y-4 text-gray-700 leading-relaxed">
            {NON_COMPRIS.map((l) => (
              <li key={l} className="flex gap-4">
                <span aria-hidden className="mt-3 w-3 h-0.5 bg-gray-500 shrink-0" />
                {l}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-[#f5f0ea]">
        <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-20 lg:py-24 grid lg:grid-cols-2 gap-14 lg:gap-20">
          <div>
            <h2 className="text-5xl uppercase tracking-tight text-gray-900 leading-none mb-8">L&apos;objet</h2>
            <ListeFaits lignes={FICHE_COMMUNE} />
          </div>
          <div>
            <h2 className="text-5xl uppercase tracking-tight text-gray-900 leading-none mb-8">L&apos;obtenir</h2>
            <ListeFaits lignes={CONDITIONS_COMMUNES} />
          </div>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-6 py-20 lg:py-24">
        <h2 className="text-5xl uppercase tracking-tight text-gray-900 leading-none mb-8">Avant de vous lancer</h2>
        <div className="border-t border-gray-300">
          {FAQ.map(([q, r], i) => (
            <details key={q} open={i === 0} className="group border-b border-gray-300">
              <summary className="py-5 flex items-center justify-between gap-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <h3 className="font-space-grotesk font-medium text-gray-900">{q}</h3>
                <span aria-hidden className="shrink-0 text-orange-500 text-2xl leading-none transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="pb-6 pr-8 text-gray-700 leading-relaxed">{r}</p>
            </details>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-4">
          <LienPlein href="/configurateur?offre=custom">Composer mon Custom</LienPlein>
          <LienFin href="/pro">Cinq barils ou plus ? L&apos;offre Entreprise</LienFin>
        </div>
      </section>

      <Footer />
    </div>
  );
}

/** Élévation du fût à l'échelle : une unité = un millimètre, bandes cotées. */
function PlanBandes() {
  const R = FUT.diametre / 2;
  const Rv = FUT.diametreVirole / 2;
  // Projection d'un développé de 600 mm vu de face : l'arc se raccourcit.
  const demi = (largeur: number) => Rv * Math.sin(Math.min(Math.PI / 2, largeur / 2 / Rv));
  const y = (mm: number) => 40 + FUT.hauteur - mm;
  return (
    <svg
      viewBox="0 0 900 990"
      className="w-full max-w-xl mx-auto"
      role="img"
      aria-label="Vue de face du baril avec ses trois bandes : haute 600 par 240 millimètres, centrale 600 par 210, basse 600 par 225."
    >
      <g fill="none" stroke="#1e1e1e" strokeWidth="3">
        <rect x={330 - Rv} y={y(FUT.hauteur)} width={Rv * 2} height={FUT.hauteur} fill="#f5f0ea" />
        {[FUT.hauteur - 18, 0].map((b) => (
          <rect key={b} x={330 - R} y={y(b + 18)} width={R * 2} height={18} rx="7" fill="#f5f0ea" />
        ))}
        {[598, 303].map((c) => (
          <rect key={c} x={330 - R} y={y(c + 14)} width={R * 2} height={28} rx="14" fill="#f5f0ea" />
        ))}
      </g>
      {ZONE_IDS.map((id) => {
        const z = ZONES[id];
        const d = demi(z.largeur);
        const milieu = (y(z.yMax) + y(z.yMin)) / 2;
        return (
          <g key={id}>
            <rect
              x={330 - d}
              y={y(z.yMax)}
              width={d * 2}
              height={hauteurZone(id)}
              fill="#f97316"
              fillOpacity="0.16"
              stroke="#f97316"
              strokeWidth="3"
              strokeDasharray="12 8"
            />
            <g stroke="#1e1e1e" strokeWidth="1.5">
              <line x1={330 + d + 12} x2="700" y1={y(z.yMax)} y2={y(z.yMax)} opacity="0.4" />
              <line x1={330 + d + 12} x2="700" y1={y(z.yMin)} y2={y(z.yMin)} opacity="0.4" />
              <line x1="684" x2="684" y1={y(z.yMax)} y2={y(z.yMin)} />
            </g>
            <text x="712" y={milieu + 10} fontSize="32" fill="#1e1e1e" className="font-space-grotesk">
              {hauteurZone(id)} mm
            </text>
          </g>
        );
      })}
    </svg>
  );
}
