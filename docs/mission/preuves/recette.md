# Recette automatique

08/12/2026 20:43:40 — **100/100** scénarios réussis.

Site compilé (`next build`), PostgreSQL réel jetable, Stripe et Supabase simulés, e-mails interceptés. Aucun appel à la production.

| Groupe | Scénario | Résultat |
|---|---|---|
| Commande | Monochrome 329 €, jusqu'au dossier | réussi |
| Commande | Signature 379 € (modèle d'essai) | réussi |
| Commande | Custom 399 € avec visuel valide | réussi |
| Commande | Panier mixte, total recalculé | réussi |
| Commande | Prix envoyé par le navigateur ignoré | réussi |
| Commande | Cinq barils renvoyés vers Entreprise | réussi |
| Commande | Quantités négative, nulle, décimale refusées | réussi |
| Commande | Consentements obligatoires | réussi |
| Commande | Configuration inexistante refusée | réussi |
| Territoire | Retrait depuis Paris refusé avant paiement | réussi |
| Territoire | Livraison (fermée) refusée, liste d'attente ouverte | réussi |
| Configuration | Hors zone, basse résolution, teinte et finition inconnues refusés | réussi |
| Configuration | Fichier d'un autre client refusé sans son jeton | réussi |
| Configuration | Immuable en base | réussi |
| Fichiers | SVG, HTML, PDF, texte déguisés refusés | réussi |
| Fichiers | Trop petit, trop lourd, trop allongé refusés | réussi |
| Fichiers | Charge cachée et métadonnées retirées | réussi |
| Paiement | Signature de webhook invalide refusée | réussi |
| Paiement | Échec : e-mail, reprise, puis succès | réussi |
| Paiement | Session expirée : nouvelle session, commande conservée | réussi |
| Paiement | Événement dupliqué (même id, puis autre id), concurrence ×8 | réussi |
| Paiement | Double clic : une seule commande, une seule session | réussi |
| Paiement | Montant différent : incident, pas de fabrication | réussi |
| Paiement | Paiement orphelin signalé, jamais perdu | réussi |
| Paiement | Webhook perdu : la page de succès confirme | réussi |
| Paiement | Webhook perdu et page fermée : la tâche quotidienne rattrape | réussi |
| Paiement | Panne Stripe à la création : reprise sans doublon | réussi |
| Paiement | Remboursement total par la gestion : annulation confirmée par Stripe | réussi |
| Paiement | Litige bancaire signalé | réussi |
| Fabrication | Dossier PDF et archive ZIP complets | réussi |
| Fabrication | Cycle complet jusqu'à la remise, e-mails à chaque étape | réussi |
| Fabrication | Commande non payée : fabrication impossible | réussi |
| Fabrication | Résolution moyenne : bon à tirer, correction, puis accord | réussi |
| Fabrication | Incident atelier : explication exigée, gestion prévenue | réussi |
| Modification | Avant fabrication : acceptée, tracée, ancienne version conservée | réussi |
| Modification | Après début de fabrication : refusée | réussi |
| Modification | Teinte invalide ou jeton faux refusés | réussi |
| SAV | Question courante résolue immédiatement | réussi |
| SAV | Suivi : état réel, aucun lien signé à l'écran | réussi |
| SAV | Commande d'autrui : rien n'est révélé | réussi |
| SAV | Modification selon l'état de fabrication | réussi |
| SAV | Remboursement et propos sensibles : jamais d'engagement, escalade | réussi |
| SAV | Réponse du client, réponse de l'équipe, clôture | réussi |
| SAV | HTML du client neutralisé dans l'e-mail | réussi |
| Entreprise | Paliers 4, 5, 9, 10, 19, 20, 49, 50 | réussi |
| Entreprise | Proposition PDF, informations manquantes, relance unique | réussi |
| Entreprise | Deux étapes : contact seul, proposition aussitôt, puis précisions | réussi |
| Entreprise | Pot de miel et champs absents | réussi |
| Sécurité | Pages et API à jeton fermées sans jeton | réussi |
| Sécurité | Gestion refusée aux anonymes et aux clients | réussi |
| Sécurité | Gestion ouverte à l'administrateur, tous onglets, export CSV | réussi |
| Sécurité | Commandes d'un compte : seulement les siennes | réussi |
| Sécurité | Anciennes portes fermées | réussi |
| Sécurité | Injection SQL et JSON malformé sans effet | réussi |
| Sécurité | Limiteur de débit | réussi |
| Sécurité | Rôles anonymes sans accès au schéma | réussi |
| Sécurité | Journal non réécrivable | réussi |
| Sécurité | En-têtes de sécurité | réussi |
| Sécurité | Lien de suivi : même réponse qu'une commande existe ou non | réussi |
| Entreprise | Devis de 10 barils transformé en commande, payé, bon à tirer exigé | réussi |
| Contre-expertise | Rejeu SAV : aucun lien signé | réussi |
| Contre-expertise | Commande payée jamais annulée, même abandonnée et session introuvable ailleurs | réussi |
| Contre-expertise | Activité « __proto__ » refusée, gestion debout | réussi |
| Contre-expertise | Réponse Stripe perdue : même session reprise | réussi |
| Contre-expertise | Commande impayée jamais fabricable, même par la gestion | réussi |
| Contre-expertise | Incident levé : refusé si le montant encaissé est faux ; facture exigée partout | réussi |
| Contre-expertise | Incident levé à bon droit : facture, confirmation, dossier | réussi |
| Contre-expertise | Rembourser un double paiement laisse la vente intacte | réussi |
| Contre-expertise | Rétractation en fabrication : arrêt, atelier prévenu | réussi |
| Contre-expertise | Entreprise : jamais fabriquée sans bon à tirer approuvé | réussi |
| Contre-expertise | Entreprise : 30 jours pour régler, puis reconversion possible | réussi |
| Contre-expertise | Purge d'une commande Entreprise impayée d'un an | réussi |
| Contre-expertise | Six requêtes simultanées, même clé : une commande, aucune erreur | réussi |
| Contre-expertise | Factures : suite sans trou, figées, avoir au remboursement | réussi |
| Contre-expertise | Remboursement arrivé avant la confirmation : rien n'est fabriqué | réussi |
| Contre-expertise | Remboursement total en fabrication : arrêt et alerte | réussi |
| Contre-expertise | Deux remboursements partiels identiques distincts, plafond respecté | réussi |
| Contre-expertise | Correction demandée : l'ancien bon à tirer ne vaut plus | réussi |
| Contre-expertise | Teinte modifiée après accord : nouvelle validation exigée | réussi |
| Contre-expertise | SVG dans l'aperçu : jamais décodé | réussi |
| Contre-expertise | Fichier stocké borné à 4 Mo | réussi |
| Contre-expertise | Purge : configuration et fichier non commandés à 30 jours, commandés conservés | réussi |
| Contre-expertise | Effacement RGPD des échanges, commandes payées conservées | réussi |
| Contre-expertise | Incident jamais masqué par des paniers abandonnés | réussi |
| Contre-expertise | Rétractation en ligne : accusée, une fois ; Custom exclu | réussi |
| Contre-expertise | Lien d'hameçonnage dans le nom refusé, rien ne part ; caractère nul accepté | réussi |
| Anti-spam | Robots écartés sans le savoir : pot de miel, envoi éclair, publicité | réussi |
| Anti-spam | Lien d'une demande pro désamorcé et signalé à la gestion | réussi |
| Contre-expertise | Un même destinataire ne peut pas être inondé | réussi |
| Contre-expertise | Message libre de la gestion au client (retard confirmé) | réussi |
| Contre-expertise | Image cliente servie sans aucun droit | réussi |
| Exploitation | Commande non payée annulée après 7 jours | réussi |
| Exploitation | Avis à J+7 une seule fois, clôture à J+15 | réussi |
| Exploitation | Commande stagnante : rappel à l'atelier, signalement | réussi |
| Exploitation | E-mail en échec : repris plus tard, puis signalé | réussi |
| Exploitation | Interruption du serveur : commande et brouillon conservés, reprise | réussi |
| Exploitation | Base indisponible pendant le webhook : 500, puis rejeu réussi | réussi |
| Exploitation | Sauvegarde et restauration des commandes payées | réussi |
| Pages | Pages publiques servies | réussi |
| Pages | Plus aucun prix ou territoire périmé dans le HTML | réussi |
