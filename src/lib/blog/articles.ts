import type { Article, Bloc } from "./types";
import { slugifier, texteBrut } from "./texte";
import thermolaquage from "./articles/thermolaquage-definition-etapes-avantages";
import futMetallique from "./articles/fut-metallique-200-litres-dimensions-poids";
import couleurRal from "./articles/choisir-couleur-ral";
import decoIndustrielle from "./articles/deco-industrielle-idees-baril-metallique";
import barilProfessionnels from "./articles/baril-personnalise-professionnels";
import barilMangeDebout from "./articles/baril-mange-debout-maison-restaurant";
import prixBarilDeco from "./articles/prix-baril-deco-fut-metallique-200-litres";
import peindreFut from "./articles/peindre-fut-metallique-200-litres";
import barilExterieur from "./articles/baril-metal-exterieur-terrasse-jardin";
import vocabulaireBaril from "./articles/baril-fut-tonneau-bidon-difference";

/**
 * Du plus récent au plus ancien.
 *
 * Un article ne renvoie dans son corps qu'à des articles publiés AVANT lui :
 * un lien vers un texte daté de plus tard trahirait une date de publication
 * arrangée. Les renvois vers les plus récents passent par « À lire aussi »,
 * calculé au rendu.
 */
export const ARTICLES: Article[] = [
  // Les articles d'une même journée gardent l'ordre de cette liste : le tri est
  // stable, le premier de la journée est donc « à la une ».
  barilMangeDebout,
  prixBarilDeco,
  peindreFut,
  barilExterieur,
  vocabulaireBaril,
  thermolaquage,
  futMetallique,
  couleurRal,
  decoIndustrielle,
  barilProfessionnels,
].sort((a, b) => b.publieLe.localeCompare(a.publieLe));

export function getArticle(slug: string) {
  return ARTICLES.find((article) => article.slug === slug);
}

/**
 * « À lire aussi » : d'abord les articles de la même rubrique, puis les plus
 * récents. Trois liens identiques sous chaque article n'apprennent rien à un
 * moteur ; des liens qui suivent le sujet disent quels textes se complètent.
 */
export function articlesLies(slug: string, nombre = 3) {
  const courant = getArticle(slug);
  return ARTICLES.filter((article) => article.slug !== slug)
    .map((article, rang) => ({
      article,
      priorite: courant && article.rubrique === courant.rubrique ? 0 : 1,
      rang,
    }))
    .sort((a, b) => a.priorite - b.priorite || a.rang - b.rang)
    .slice(0, nombre)
    .map(({ article }) => article);
}

/** Numéro de parution, dans l'ordre chronologique : le premier article est le n° 1. */
export function numero(article: Article) {
  return ARTICLES.length - ARTICLES.indexOf(article);
}

export function derniereModification(article: Article) {
  return article.misAJourLe ?? article.publieLe;
}

export function sommaire(article: Article) {
  return article.corps
    .filter((bloc): bloc is Extract<Bloc, { type: "h2" }> => bloc.type === "h2")
    .map((bloc) => ({ id: slugifier(bloc.texte), texte: texteBrut(bloc.texte) }));
}

function textesDuBloc(bloc: Bloc): string[] {
  switch (bloc.type) {
    case "liste":
      return bloc.items;
    case "tableau":
      return [...bloc.entetes, ...bloc.lignes.flat()];
    case "encadre":
      return [bloc.titre, bloc.texte];
    default:
      return [bloc.texte];
  }
}

export function nombreDeMots(article: Article) {
  return [
    article.extrait,
    ...article.corps.flatMap(textesDuBloc),
    ...article.faq.flatMap((q) => [q.question, q.reponse]),
  ]
    .map(texteBrut)
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
}

/** 230 mots par minute : la vitesse de lecture courante d'un texte en français. */
export function tempsDeLecture(article: Article) {
  return Math.max(1, Math.round(nombreDeMots(article) / 230));
}
