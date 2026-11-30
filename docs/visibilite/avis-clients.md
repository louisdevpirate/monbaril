# Avis clients : procédure et modèles de réponse

Principes (spec §57) : avis authentiques et volontaires, invitation neutre à tout client réel, aucun filtrage, aucune note suggérée, aucun faux témoignage, aucune contrepartie en échange d'un avis positif. Le message n'est envoyé qu'après validation du fondateur.

## 1. Procédure

1. **Qui** : tout client ayant retiré ou reçu son baril (commande payée, produit remis). Pas de tri selon la satisfaction supposée. Pas d'invitation si litige ouvert : traiter d'abord le SAV, puis inviter quand même, sans condition.
2. **Quand** : 7 à 14 jours après la remise, une seule relance 7 jours plus tard (le cron `/api/cron/review-requests` existe : vérifier qu'il envoie le même message à tous et ne filtre pas sur la note ou le sentiment).
3. **Où** : lien d'avis Google (une fois la fiche créée), même lien pour tous. Autre plateforme possible : proposer en plus, sans l'imposer.
4. **Comment** : le même modèle pour tous (ci-dessous). Pas de « notez-nous 5 étoiles », pas d'avis rédigé pour le client, pas d'avis donné sur place avec le matériel de MonBaril, pas d'avis par les employés ou proches, pas de remise ou cadeau en échange.
5. **Suivi** : tableau (date remise, date invitation, avis reçu oui/non, note, plateforme). Mesurer le taux de réponse, pas la moyenne.
6. **Affichage sur le site** : ne publier que des avis réels, avec accord du client pour une citation ; pas d'`AggregateRating` dans le JSON-LD avant un volume d'avis tiers vérifiables (Google, etc.).
7. **Signalement** : un avis faux, injurieux ou hors sujet se signale à la plateforme ; jamais de suppression demandée parce qu'il est négatif.

## 2. Modèle d'invitation (neutre)

**Objet :** Votre retour sur votre baril MonBaril

Bonjour [Prénom],

Votre baril vous a été remis il y a quelques jours. Si vous le souhaitez, vous pouvez partager votre expérience, positive ou non, sur notre fiche Google : [lien]. Cela aide d'autres personnes à se faire leur propre idée, et nous permet de nous améliorer.

Ce n'est pas obligatoire. Pour toute question ou problème, répondez simplement à ce message.

[Prénom] — MonBaril

## 3. Modèles de réponse

Règles : répondre dans les 48 h ouvrées, signer, rester factuel, ne jamais révéler de donnée personnelle (nom complet, commande, adresse), ne pas se justifier en public sur les détails d'un litige, proposer un canal privé.

**Positif**
> Merci [Prénom] pour votre retour. Nous sommes heureux que votre baril vous plaise. N'hésitez pas à nous envoyer une photo si vous êtes d'accord pour qu'elle soit publiée. — [Prénom], MonBaril

**Mitigé**
> Merci [Prénom] d'avoir pris le temps de détailler votre expérience. Nous retenons [point précis cité par le client] et nous allons y réfléchir. Si vous le souhaitez, écrivez-nous à contact@monbaril.fr afin que nous échangions sur [point précis]. — [Prénom], MonBaril

**Négatif**
> Bonjour [Prénom], nous sommes désolés que votre expérience n'ait pas été à la hauteur. Nous aimerions comprendre ce qui s'est passé et chercher une solution. Pouvez-vous nous écrire à contact@monbaril.fr ou nous appeler au 07 70 59 36 04 en rappelant votre numéro de commande ? — [Prénom], MonBaril

**Litige (défaut produit, désaccord sur la commande, menace de recours)**
> Bonjour [Prénom], nous avons bien pris note de votre message. Pour traiter votre demande sérieusement, nous vous contactons en privé à l'adresse liée à votre commande. Merci de nous écrire à contact@monbaril.fr en précisant votre numéro de commande et, si possible, des photos. — [Prénom], MonBaril

Pour un litige : pas d'accusation publique, pas d'argument juridique en réponse, pas de promesse de remboursement ou de délai avant décision du fondateur (voir procédure SAV, spec partie XI), conserver les échanges. Si l'avis est manifestement faux (pas de client correspondant), le signaler à la plateforme et répondre : « Nous ne retrouvons pas de commande correspondant à cet avis. Pouvez-vous nous contacter afin que nous puissions vérifier ? ».

## 4. À ne jamais faire

Acheter ou échanger des avis, écrire des avis soi-même, trier les destinataires selon leur humeur, demander la suppression d'un avis négatif contre compensation, répondre avec agressivité ou ironie, copier-coller la même réponse à des avis différents.
