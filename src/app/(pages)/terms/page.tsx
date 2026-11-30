import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/sections/Footer";
import { FUT } from "@/lib/offre/produit";
import { REMISE } from "@/lib/offre/territoire";
import {
  MENTION_TVA,
  PRIX_UNITAIRE,
  QUANTITE_MAX_BOUTIQUE,
  QUANTITE_MIN_ENTREPRISE,
  formatEuros,
} from "@/lib/offre/tarif";

/*
 * TEXTE À FAIRE VALIDER PAR UN JURISTE avant l'ouverture des ventes. Points
 * précis à confirmer, aussi listés dans docs/mission/VERITE.md :
 *  - art. 6 : l'exception L.221-28 3° est appliquée au Custom. Le Monochrome,
 *    fabriqué dans une teinte choisie sur nuancier, conserve ici les 14 jours
 *    déjà promis par le site : choix le plus protecteur du client ;
 *  - art. 5 : délai de fabrication « indicatif », borné par les 30 jours de
 *    l'article L.216-1 à défaut d'autre date convenue ;
 *  - art. 7 : encadré des garanties (annexe de l'article D.211-2) ;
 *  - art. 11 : le médiateur n'est pas désigné, son adhésion est obligatoire.
 */
const MISE_A_JOUR = "30 novembre 2026";

export const metadata: Metadata = {
  title: "Conditions générales de vente",
  description:
    "Conditions de vente des barils MonBaril : commande, prix, retrait à Longvic, rétractation, produits Custom, garanties légales.",
  alternates: { canonical: "/terms" },
};

function Article({ n, titre, children }: { n: number; titre: string; children: React.ReactNode }) {
  return (
    <section id={`article-${n}`} className="scroll-mt-24 py-8 border-t border-gray-300">
      <h2 className="text-3xl text-gray-900 leading-none mb-5">
        Article {n} — {titre}
      </h2>
      <div className="space-y-4 text-gray-800 leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-2 [&_a]:underline [&_a]:decoration-orange-500 [&_a]:decoration-2 [&_a]:underline-offset-4">
        {children}
      </div>
    </section>
  );
}

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-6 py-14 lg:py-20">
        <h1 className="text-5xl md:text-7xl uppercase tracking-tight text-gray-900 leading-[0.9]">
          Conditions générales de vente
        </h1>
        <p className="mt-5 mb-12 text-gray-600">Mises à jour le {MISE_A_JOUR}.</p>

        <Article n={1} titre="Objet">
          <p>
            Ces conditions régissent les ventes conclues sur monbaril.fr entre MonBaril™, nom commercial de Louis Dole,
            entreprise individuelle (SIRET 953 361 540 00016), 330 rue de la Via Agrippa, 21600 Longvic, et ses clients.
            L&apos;identité complète figure dans les <Link href="/mentions-legales">mentions légales</Link>.
          </p>
          <p>Le client les accepte avant de payer. La version applicable est celle en ligne le jour de la commande.</p>
        </Article>

        <Article n={2} titre="Produits">
          <p>
            MonBaril vend des fûts métalliques d&apos;origine industrielle, préparés et thermolaqués à la commande, comme
            objets de décoration : {FUT.hauteur} mm de haut, {FUT.diametre} mm de diamètre, environ {FUT.masseKg} kg.
          </p>
          <ul>
            <li>
              <strong>Monochrome</strong> : une teinte RAL et une finition au choix.
            </li>
            <li>
              <strong>Custom</strong> : une teinte, une finition et jusqu&apos;à trois visuels fournis par le client, posés
              sur les bandes prévues.
            </li>
            <li>
              <strong>Signature</strong> : créations de la marque, lorsqu&apos;elles sont proposées à la vente.
            </li>
            <li>
              <strong>Entreprise</strong> : lots à partir de {QUANTITE_MIN_ENTREPRISE} unités, sur proposition acceptée par
              écrit.
            </li>
          </ul>
          <p>
            Les fûts ont eu une première vie : de légères variations de surface sont possibles. L&apos;aperçu à l&apos;écran
            est indicatif ; le code RAL fait foi. Aucun usage alimentaire, structurel, porteur ou en extérieur permanent
            n&apos;est garanti.
          </p>
        </Article>

        <Article n={3} titre="Commande">
          <ol>
            <li>Composition du baril dans le configurateur, puis mise au panier.</li>
            <li>Vérification du code postal : la vente en ligne est réservée aux habitants de Côte-d&apos;Or (21).</li>
            <li>Récapitulatif, acceptation de ces conditions et paiement.</li>
            <li>Confirmation par e-mail, avec un lien de suivi.</li>
          </ol>
          <p>
            La commande en ligne est limitée à {QUANTITE_MAX_BOUTIQUE} unités. Aucun compte client n&apos;est nécessaire.
          </p>
          <p>
            <strong>Visuels.</strong> Le client garantit détenir les droits sur les fichiers qu&apos;il importe. MonBaril
            peut refuser un fichier illicite, dont les droits paraissent douteux ou impropre à l&apos;impression ; la
            commande est alors corrigée avec le client, ou annulée et remboursée. Si un bon à tirer est envoyé, la
            fabrication attend son accord.
          </p>
        </Article>

        <Article n={4} titre="Prix et paiement">
          <p>
            Prix unitaires : Monochrome {formatEuros(PRIX_UNITAIRE.monochrome)}, Signature{" "}
            {formatEuros(PRIX_UNITAIRE.signature)}, Custom {formatEuros(PRIX_UNITAIRE.custom)}. Les prix Entreprise
            figurent sur la <Link href="/pro">page dédiée</Link>. Ils sont en euros et nets : <strong>{MENTION_TVA}</strong>.
          </p>
          <p>
            Le paiement est exigible à la commande, par carte bancaire, via Stripe. Les données de carte ne transitent pas
            par les serveurs de MonBaril.
          </p>
        </Article>

        <Article n={5} titre="Fabrication et remise">
          <p>
            <strong>Retrait.</strong> {REMISE.retrait.lieu}. Gratuit. {REMISE.retrait.consigne}
          </p>
          <p>
            <strong>Livraison.</strong> Elle n&apos;est pas proposée à ce jour. Si une livraison locale ouvre, son prix et
            ses communes seront affichés avant le paiement.
          </p>
          <p>
            <strong>Délai.</strong> La fabrication prend 7 à 10 jours ouvrés, à titre indicatif. Sauf autre date convenue,
            le baril est mis à disposition au plus tard 30 jours après la commande (article L.216-1 du Code de la
            consommation). En cas de retard, le client peut agir dans les conditions des articles L.216-6 et suivants.
          </p>
          <p>
            Le client vérifie le baril au retrait. Le risque lui est transféré lorsqu&apos;il, ou la personne qu&apos;il a
            désignée, en prend possession.
          </p>
        </Article>

        <Article n={6} titre="Droit de rétractation">
          <p>
            <strong>Monochrome.</strong> Le consommateur dispose de 14 jours à compter du retrait pour se rétracter, sans
            motif (article L.221-18). Il le fait savoir à contact@monbaril.fr, avec le formulaire ci-dessous ou toute autre
            déclaration claire, puis rapporte le baril dans les 14 jours suivants, à Longvic, sur rendez-vous.
          </p>
          <p>
            Le transport de retour est à sa charge. MonBaril rembourse toutes les sommes versées dans les 14 jours suivant
            l&apos;information de la rétractation, remboursement qui peut être différé jusqu&apos;à la récupération du baril
            (article L.221-24). Le client répond de la dépréciation résultant de manipulations autres que celles
            nécessaires pour établir la nature et les caractéristiques du bien.
          </p>
          {/* À CONFIRMER PAR UN JURISTE : périmètre de l'exception L.221-28 3°. */}
          <p>
            <strong>Custom.</strong> Ce baril est confectionné selon les spécifications du consommateur et nettement
            personnalisé : le droit de rétractation ne peut pas être exercé (article L.221-28, 3°). Cette exception est
            rappelée avant le paiement. Elle ne prive d&apos;aucune garantie légale.
          </p>
          <div className="bg-[#f5f0ea] p-6">
            <p className="font-medium text-gray-900">Formulaire de rétractation</p>
            <p className="mt-3">
              À l&apos;attention de MonBaril, 330 rue de la Via Agrippa, 21600 Longvic, contact@monbaril.fr : je vous
              notifie ma rétractation du contrat portant sur le baril suivant : … Commandé le … / reçu le … Numéro de
              commande : … Nom : … Adresse : … Date : … Signature (si envoi papier).
            </p>
          </div>
        </Article>

        <Article n={7} titre="Garanties légales">
          <p>
            MonBaril répond des défauts de conformité (articles L.217-3 et suivants du Code de la consommation) et des
            vices cachés (articles 1641 et suivants du Code civil).
          </p>
          {/* Encadré de l'annexe à l'article D.211-2 : à relire mot à mot par un juriste. */}
          <div className="border-2 border-gray-900 p-6 space-y-4">
            <p>
              Le consommateur dispose d&apos;un délai de deux ans à compter de la délivrance du bien pour obtenir la mise
              en œuvre de la garantie légale de conformité en cas d&apos;apparition d&apos;un défaut de conformité. Durant
              ce délai, il n&apos;est tenu d&apos;établir que l&apos;existence du défaut, et non sa date d&apos;apparition.
            </p>
            <p>
              Cette garantie lui donne droit à la réparation ou au remplacement du bien dans un délai de trente jours
              suivant sa demande, sans frais et sans inconvénient majeur. Un bien réparé bénéficie d&apos;une extension de
              six mois ; si le consommateur demande la réparation et que le vendeur impose le remplacement, la garantie est
              renouvelée pour deux ans à compter du remplacement.
            </p>
            <p>
              Le consommateur peut obtenir une réduction du prix en conservant le bien, ou mettre fin au contrat contre
              remboursement intégral et restitution du bien, si le vendeur refuse la réparation ou le remplacement, si
              ceux-ci interviennent après trente jours, lui causent un inconvénient majeur, ou si la non-conformité
              persiste. Il y a droit immédiatement lorsque le défaut est si grave qu&apos;il le justifie. Le contrat ne peut
              être résolu pour un défaut mineur.
            </p>
            <p>
              Toute période d&apos;immobilisation du bien en vue de sa réparation ou de son remplacement suspend la garantie
              qui restait à courir. Ces droits résultent des articles L.217-1 à L.217-32 du Code de la consommation. Le
              vendeur qui fait obstacle de mauvaise foi à leur mise en œuvre encourt une amende civile (article L.241-5).
            </p>
            <p>
              Le consommateur bénéficie également de la garantie légale des vices cachés (articles 1641 à 1649 du Code
              civil), pendant deux ans à compter de la découverte du défaut : réduction du prix si le bien est conservé, ou
              remboursement intégral contre restitution.
            </p>
          </div>
          <p>
            Pour les mettre en œuvre : page <Link href="/aide">Aide</Link>, contact@monbaril.fr, ou 330 rue de la Via
            Agrippa, 21600 Longvic.
          </p>
        </Article>

        <Article n={8} titre="Responsabilité">
          <p>
            Le baril est un objet de décoration. MonBaril ne répond pas des dommages causés par un emploi contraire à cette
            destination. Rien dans ces conditions ne limite les droits que la loi donne au consommateur.
          </p>
        </Article>

        <Article n={9} titre="Propriété intellectuelle">
          <p>
            Les textes, images, dessins et modèles du site appartiennent à MonBaril ou à ses ayants droit. Le client reste
            titulaire de ses visuels : il autorise MonBaril à les reproduire dans la seule mesure nécessaire à la
            fabrication de sa commande.
          </p>
        </Article>

        <Article n={10} titre="Données personnelles">
          <p>
            Elles sont traitées comme l&apos;indique la <Link href="/privacy">politique de confidentialité</Link>.
          </p>
        </Article>

        <Article n={11} titre="Réclamation et médiation">
          <p>
            Toute réclamation se fait d&apos;abord auprès de MonBaril : page <Link href="/aide">Aide</Link> ou
            contact@monbaril.fr.
          </p>
          <p>
            À défaut d&apos;accord, le consommateur peut saisir gratuitement un médiateur de la consommation (articles
            L.612-1 et suivants du Code de la consommation).
          </p>
          <p className="border-l-4 border-orange-500 bg-[#f5f0ea] px-5 py-4">
            <strong>Médiateur désigné :</strong> [médiateur à compléter]
          </p>
        </Article>

        <Article n={12} titre="Droit applicable">
          <p>
            Ces conditions sont soumises au droit français, sans priver le consommateur des règles impératives qui le
            protègent. À défaut de solution amiable, le litige relève des tribunaux compétents selon la loi.
          </p>
        </Article>
      </div>
      <Footer />
    </div>
  );
}
