import type { Metadata } from "next";
import Footer from "@/components/sections/Footer";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description: "Les données que MonBaril traite pour vos commandes, fichiers, devis et demandes d'aide, pourquoi, combien de temps, et vos droits.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-12">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Politique de Confidentialité
          </h1>
          <p className="text-lg text-gray-600">
            MonBaril™ - Protection de vos données personnelles
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Dernière mise à jour : 30 novembre 2026
          </p>
        </div>

        {/* Introduction */}
        <div className="bg-gray-50 p-8 rounded-lg mb-8">
          <h2 className="text-2xl font-semibold text-gray-900 mb-4">Introduction</h2>
          <p className="text-gray-700 leading-relaxed">
            MonBaril™ s'engage à protéger votre vie privée et vos données personnelles. 
            Cette politique de confidentialité explique comment nous collectons, utilisons, 
            stockons et protégeons vos informations conformément au Règlement Général sur 
            la Protection des Données (RGPD) et à la loi française.
          </p>
        </div>

        {/* Contenu */}
        <div className="prose prose-lg max-w-none">
          
          {/* Article 1 - Responsable du traitement */}
          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Article 1 - Responsable du traitement</h2>
            <div className="bg-gray-50 p-6 rounded-lg">
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>MonBaril™</strong> est responsable du traitement de vos données personnelles.
              </p>
              <div className="text-gray-700 space-y-2">
                <p><strong>Raison sociale :</strong> MonBaril™ — entreprise individuelle (SIRET 953 361 540 00016)</p>
                <p><strong>Email :</strong> contact@monbaril.fr</p>
                <p><strong>Adresse :</strong> 330 rue de la Via Agrippa, 21600 Longvic, France</p>
              </div>
            </div>
          </section>

          {/* Article 2 - Données collectées */}
          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Article 2 - Données collectées</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Nous collectons les données personnelles suivantes :
            </p>
            
            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-gray-50 p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Commande, avec ou sans compte</h3>
                <ul className="list-disc list-inside text-gray-700 space-y-1">
                  <li>Nom, e-mail, téléphone</li>
                  <li>Code postal, commune, adresse si elle est nécessaire</li>
                  <li>Configuration du baril, montant, état et historique de la commande</li>
                  <li>Référence du paiement ; vos données de carte sont saisies chez Stripe et ne nous parviennent pas</li>
                </ul>
              </div>
              <div className="bg-gray-50 p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Fichiers importés (Custom)</h3>
                <ul className="list-disc list-inside text-gray-700 space-y-1">
                  <li>Vos images, réencodées à l'import : leurs métadonnées, dont la localisation, sont supprimées</li>
                  <li>Votre déclaration de droits sur ces images</li>
                  <li>Le bon à tirer et votre réponse, le cas échéant</li>
                </ul>
              </div>
              <div className="bg-gray-50 p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Devis Entreprise</h3>
                <ul className="list-disc list-inside text-gray-700 space-y-1">
                  <li>Société, contact, e-mail, téléphone</li>
                  <li>Activité, quantité, usage, teinte, échéance, commune, contraintes</li>
                </ul>
              </div>
              <div className="bg-gray-50 p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Aide et contact</h3>
                <ul className="list-disc list-inside text-gray-700 space-y-1">
                  <li>E-mail, numéro de commande si vous l'indiquez</li>
                  <li>Le contenu de vos messages et nos réponses</li>
                </ul>
              </div>
              <div className="bg-gray-50 p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Liste d'attente</h3>
                <ul className="list-disc list-inside text-gray-700 space-y-1">
                  <li>E-mail, code postal et commune, si vous demandez à être prévenu de l'ouverture chez vous</li>
                </ul>
              </div>
              <div className="bg-gray-50 p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Compte (facultatif)</h3>
                <ul className="list-disc list-inside text-gray-700 space-y-1">
                  <li>E-mail, nom d'utilisateur, favoris</li>
                </ul>
              </div>
              <div className="bg-gray-50 p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Navigation</h3>
                <ul className="list-disc list-inside text-gray-700 space-y-1">
                  <li>Adresse IP, sous forme d'empreinte pour limiter les abus</li>
                  <li>Pages visitées et appareil, uniquement si vous acceptez la mesure d'audience</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Article 3 - Finalités du traitement */}
          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Article 3 - Finalités du traitement</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Vos données personnelles sont utilisées pour les finalités suivantes :
            </p>
            
            <div className="space-y-4">
              <div className="border-l-4 border-orange-500 pl-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Gestion des commandes</h3>
                <p className="text-gray-700">Contrôle de votre configuration, paiement, fabrication, remise et suivi</p>
              </div>
              
              <div className="border-l-4 border-orange-500 pl-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Service client</h3>
                <p className="text-gray-700">Répondre à vos demandes d'aide, traiter les réclamations et les garanties</p>
              </div>
              
              <div className="border-l-4 border-orange-500 pl-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Devis et liste d'attente</h3>
                <p className="text-gray-700">Établir et relancer une fois une proposition demandée ; vous prévenir de l'ouverture dans votre commune</p>
              </div>
              
              <div className="border-l-4 border-orange-500 pl-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Amélioration du site</h3>
                <p className="text-gray-700">Mesure d'audience, uniquement avec votre accord</p>
              </div>
            </div>
          </section>

          {/* Article 4 - Base légale */}
          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Article 4 - Base légale du traitement</h2>
            <div className="bg-gray-50 p-6 rounded-lg">
              <p className="text-gray-700 leading-relaxed mb-4">
                Le traitement de vos données repose sur les bases légales suivantes :
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-2">
                <li><strong>Exécution du contrat :</strong> Pour traiter vos commandes, vos devis et vos demandes liées</li>
                <li><strong>Intérêt légitime :</strong> Pour la sécurité du site, la lutte contre les abus et la demande d'avis après remise</li>
                <li><strong>Consentement :</strong> Pour la mesure d'audience et la liste d'attente</li>
                <li><strong>Obligation légale :</strong> Pour la comptabilité et la facturation</li>
              </ul>
            </div>
          </section>

          {/* Article 5 - Partage des données */}
          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Article 5 - Partage des données</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Vos données personnelles ne sont jamais vendues à des tiers. Elles peuvent être partagées avec :
            </p>
            
            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-gray-50 p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Prestataires de services</h3>
                <ul className="list-disc list-inside text-gray-700 space-y-1">
                  <li>Le prestataire qui thermolaque ou imprime, pour les seules données utiles à la fabrication (teinte, visuels, référence)</li>
                  <li>Stripe (paiement)</li>
                  <li>Vercel Inc. (hébergement du site)</li>
                  <li>Supabase (base de données et fichiers)</li>
                  <li>Resend (envoi des e-mails)</li>
                  <li>Google Analytics (mesure d&apos;audience, uniquement si vous l&apos;acceptez)</li>
                </ul>
              </div>
              
              <div className="bg-gray-50 p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Obligations légales</h3>
                <ul className="list-disc list-inside text-gray-700 space-y-1">
                  <li>Autorités fiscales</li>
                  <li>Forces de l'ordre</li>
                  <li>Tribunaux</li>
                  <li>Organismes de contrôle</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Article 6 - Conservation des données */}
          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Article 6 - Durée de conservation</h2>
            <div className="bg-gray-50 p-6 rounded-lg">
              <p className="text-gray-700 leading-relaxed mb-4">
                Nous conservons vos données personnelles pendant les durées suivantes :
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-2">
                <li><strong>Commandes et factures :</strong> 10 ans (obligation comptable)</li>
                <li><strong>Fichiers importés non commandés :</strong> supprimés après 30 jours</li>
                <li><strong>Configurations non commandées :</strong> supprimées après 60 jours</li>
                <li><strong>Fichiers d&apos;une commande :</strong> le temps de la fabrication et des garanties légales</li>
                <li><strong>Devis et demandes d&apos;aide :</strong> 3 ans après le dernier échange</li>
                <li><strong>Liste d&apos;attente :</strong> jusqu&apos;à l&apos;ouverture annoncée ou votre demande de retrait</li>
                <li><strong>Données de navigation :</strong> 13 mois maximum</li>
              </ul>
            </div>
          </section>

          {/* Article 7 - Vos droits */}
          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Article 7 - Vos droits</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Conformément au RGPD, vous disposez des droits suivants :
            </p>
            
            <div className="grid md:grid-cols-2 gap-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-2">Droit d'accès</h3>
                <p className="text-sm text-gray-700">Consulter vos données personnelles</p>
              </div>
              
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-2">Droit de rectification</h3>
                <p className="text-sm text-gray-700">Corriger des données inexactes</p>
              </div>
              
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-2">Droit d'effacement</h3>
                <p className="text-sm text-gray-700">Supprimer vos données</p>
              </div>
              
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-2">Droit à la portabilité</h3>
                <p className="text-sm text-gray-700">Récupérer vos données</p>
              </div>
              
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-2">Droit d'opposition</h3>
                <p className="text-sm text-gray-700">Vous opposer au traitement</p>
              </div>
              
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-2">Droit de limitation</h3>
                <p className="text-sm text-gray-700">Limiter le traitement</p>
              </div>

              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-2">Retrait du consentement</h3>
                <p className="text-sm text-gray-700">
                  Revenir à tout moment sur un accord donné, sans que cela remette en cause
                  ce qui a été fait auparavant
                </p>
              </div>
            </div>
            
            <div className="bg-gray-50 p-6 rounded-lg mt-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">Comment exercer vos droits ?</h3>
              <p className="text-gray-700 mb-2">
                Pour exercer vos droits, contactez-nous à : <strong>contact@monbaril.fr</strong>
              </p>
              <p className="text-gray-700">
                Nous vous répondrons dans un délai d'un mois. En cas de litige, 
                vous pouvez saisir la CNIL : <a href="https://www.cnil.fr" className="text-orange-500 hover:underline" target="_blank" rel="noopener noreferrer">www.cnil.fr</a>
              </p>
            </div>
          </section>

          {/* Article 8 - Cookies */}
          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Article 8 - Cookies et technologies similaires</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Notre site utilise des cookies pour améliorer votre expérience de navigation :
            </p>
            
            <div className="space-y-4">
              <div className="border-l-4 border-orange-500 pl-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Cookies essentiels</h3>
                <p className="text-gray-700">Nécessaires au fonctionnement du site (panier, session)</p>
              </div>
              
              <div className="border-l-4 border-orange-500 pl-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Cookies analytiques</h3>
                <p className="text-gray-700">Mesure d'audience et statistiques de visite</p>
              </div>
              
            </div>

            <p className="text-gray-700 leading-relaxed mt-4">
              Les cookies analytiques sont ceux de Google Analytics 4
              (<code className="text-sm">_ga</code>, <code className="text-sm">_ga_*</code>),
              d&apos;une durée de vie de 13 mois. Ils ne sont déposés qu&apos;après votre accord :
              tant que vous n&apos;avez pas répondu à la bannière, aucun script Google n&apos;est
              chargé et aucune donnée ne part vers Google.
            </p>

            <p className="text-gray-700 leading-relaxed mt-4">
              Nous ne déposons aucun cookie publicitaire et ne pratiquons aucun profilage
              à des fins de ciblage.
            </p>

            <p className="text-gray-700 leading-relaxed mt-4">
              Vous pouvez revenir sur votre choix à tout moment via le lien
              <strong> « Gérer les cookies »</strong> en bas de chaque page, ou par les
              paramètres de votre navigateur.
            </p>
          </section>

          {/* Article 9 - Sécurité */}
          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Article 9 - Sécurité des données</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Nous mettons en œuvre des mesures techniques et organisationnelles appropriées pour protéger vos données :
            </p>
            
            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-gray-50 p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Mesures techniques</h3>
                <ul className="list-disc list-inside text-gray-700 space-y-1">
                  <li>Chiffrement SSL/TLS</li>
                  <li>Réencodage des images importées</li>
                  <li>Liens de suivi signés</li>
                  <li>Contrôle d'accès</li>
                </ul>
              </div>
              
              <div className="bg-gray-50 p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Mesures organisationnelles</h3>
                <ul className="list-disc list-inside text-gray-700 space-y-1">
                  <li>Accès limité aux personnes qui traitent votre demande</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Article 10 - Transferts internationaux */}
          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Article 10 - Transferts internationaux</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Certains de nos prestataires sont établis en dehors de l&apos;Union européenne,
              principalement aux États-Unis :
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 mb-4">
              <li>Vercel Inc. (hébergement du site)</li>
              <li>Google (mesure d&apos;audience, uniquement après votre consentement)</li>
              <li>Stripe (paiement)</li>
              <li>Supabase et Resend (selon la région d&apos;hébergement choisie)</li>
            </ul>
            <p className="text-gray-700 leading-relaxed">
              Ces transferts sont encadrés par le cadre de protection des données
              UE–États-Unis (<em>EU-US Data Privacy Framework</em>) et, à défaut, par les
              clauses contractuelles types de la Commission européenne.
            </p>
          </section>

          {/* Article 11 - Modifications */}
          <section className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Article 11 - Modifications de la politique</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Cette politique de confidentialité peut être modifiée pour refléter les changements 
              dans nos pratiques ou pour des raisons légales.
            </p>
            <p className="text-gray-700 leading-relaxed">
              Toute modification importante vous sera notifiée par email ou via un avis sur notre site. 
              Nous vous encourageons à consulter régulièrement cette page.
            </p>
          </section>

        </div>
      </div>
      <Footer />
    </div>
  );
}
