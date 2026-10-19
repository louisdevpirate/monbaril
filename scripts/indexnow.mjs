/**
 * Prévient Bing (et les moteurs qui partagent IndexNow : Yandex, Seznam, Naver)
 * que des pages viennent d'être publiées ou modifiées. Google n'utilise pas
 * IndexNow : pour lui, voir « Demander une indexation » dans la Search Console.
 *
 * Usage, après un déploiement :
 *   node scripts/indexnow.mjs            # envoie toutes les URL du sitemap
 *   node scripts/indexnow.mjs /blog/xxx  # n'envoie que les chemins donnés
 *
 * La clé est publique par conception : le fichier public/<clé>.txt prouve que
 * le site est bien celui qui envoie la demande.
 */
const HOST = "www.monbaril.fr";
const KEY = "d3a78523ad7e35f01b9d0baec74174f7";

const chemins = process.argv.slice(2);
let urls;

if (chemins.length > 0) {
  urls = chemins.map((c) => `https://${HOST}${c.startsWith("/") ? c : "/" + c}`);
} else {
  const sitemap = await fetch(`https://${HOST}/sitemap.xml`).then((r) => r.text());
  urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
}

const reponse = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({
    host: HOST,
    key: KEY,
    keyLocation: `https://${HOST}/${KEY}.txt`,
    urlList: urls,
  }),
});

console.log(`${urls.length} URL envoyées — réponse ${reponse.status} ${reponse.statusText}`);
