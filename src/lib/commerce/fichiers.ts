import "server-only";
import sharp, { type Metadata, type OutputInfo } from "sharp";
import { ErreurMetier } from "./http";
import { q, un } from "./db";
import { jeton, sha256 } from "./jetons";

/** Signature réelle du fichier : sharp décoderait aussi un SVG, coûteux et actif. */
export const estImagePermise = (b: Buffer) =>
  b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
  (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) ||
  (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP");

/** Plafond des fichiers pas encore commandés : la base n'est pas un disque public. */
const QUOTA_ATTENTE = 400 * 1024 * 1024;

/** Vercel refuse un corps de requête au-delà de 4,5 Mo. */
export const TAILLE_MAX = 4 * 1024 * 1024;
const COTE_MIN = 200;
const COTE_MAX = 10_000;
const PIXELS_MAX = 40_000_000;

/**
 * Un fichier client n'est jamais conservé tel quel : il est décodé puis
 * réencodé. Les métadonnées, les données cachées après l'image et les formats
 * déguisés disparaissent dans l'opération. SVG et PDF sont refusés (contenu
 * actif) : un logo vectoriel passe par l'offre Entreprise ou le SAV.
 */
export async function enregistrerFichier(contenu: Buffer) {
  if (contenu.length === 0) throw new ErreurMetier(400, "Le fichier est vide.");
  if (contenu.length > TAILLE_MAX) throw new ErreurMetier(413, "Fichier trop lourd : 4 Mo maximum.");

  if (!estImagePermise(contenu)) {
    throw new ErreurMetier(415, "Formats acceptés : PNG, JPEG ou WebP. Pour un logo vectoriel, écrivez-nous.");
  }
  const occupe = await un<{ n: string }>(`select coalesce(sum(taille),0) n from commerce.fichiers where not utilise`);
  if (Number(occupe?.n ?? 0) > QUOTA_ATTENTE) {
    // Saturation : les brouillons de plus d'un jour cèdent la place. Un client
    // concerné réimportera son image, plutôt que de bloquer tout le monde.
    await q(`delete from commerce.fichiers where not utilise and cree_le < now() - interval '1 day'`);
    const reste = await un<{ n: string }>(`select coalesce(sum(taille),0) n from commerce.fichiers where not utilise`);
    if (Number(reste?.n ?? 0) > QUOTA_ATTENTE)
    throw new ErreurMetier(503, "L'import est momentanément saturé. Réessayez demain, ou écrivez-nous.");
  }

  let meta: Metadata;
  try {
    meta = await sharp(contenu, { limitInputPixels: PIXELS_MAX, failOn: "error" }).metadata();
  } catch {
    throw new ErreurMetier(415, "Fichier illisible. Formats acceptés : PNG, JPEG ou WebP.");
  }
  if (!meta.format || !["png", "jpeg", "webp"].includes(meta.format)) {
    throw new ErreurMetier(415, "Formats acceptés : PNG, JPEG ou WebP. Pour un logo vectoriel, écrivez-nous.");
  }
  if ((meta.pages ?? 1) > 1) throw new ErreurMetier(415, "Les images animées ne sont pas imprimables.");
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  if (Math.min(w, h) < COTE_MIN) {
    throw new ErreurMetier(422, `Image trop petite (${w} × ${h} px) pour une impression correcte : ${COTE_MIN} px minimum par côté.`);
  }
  if (Math.max(w, h) > COTE_MAX || w * h > PIXELS_MAX) {
    throw new ErreurMetier(422, `Image trop grande (${w} × ${h} px) : ${COTE_MAX} px maximum par côté.`);
  }
  const ratio = w / h;
  if (ratio > 20 || ratio < 1 / 20) throw new ErreurMetier(422, "Image trop allongée pour être posée sur le baril.");

  let sortie: Buffer;
  let mime: string;
  let info: OutputInfo;
  try {
    const base = sharp(contenu, { limitInputPixels: PIXELS_MAX, failOn: "error" }).rotate().toColorspace("srgb");
    const alpha = meta.hasAlpha;
    const r = alpha
      ? await base.png({ compressionLevel: 9 }).toBuffer({ resolveWithObject: true })
      : await base.jpeg({ quality: 95, chromaSubsampling: "4:4:4" }).toBuffer({ resolveWithObject: true });
    sortie = r.data;
    info = r.info;
    mime = alpha ? "image/png" : "image/jpeg";
    // Un réencodage peut gonfler : jamais plus que ce qu'on accepte en entrée.
    for (const quality of [95, 88, 78]) {
      if (sortie.length <= TAILLE_MAX) break;
      const r2 = await sharp(contenu, { limitInputPixels: PIXELS_MAX }).rotate().toColorspace("srgb").webp({ quality, alphaQuality: 100 }).toBuffer({ resolveWithObject: true });
      sortie = r2.data;
      info = r2.info;
      mime = "image/webp";
    }
  } catch {
    throw new ErreurMetier(415, "Fichier endommagé : réexportez-le puis importez-le à nouveau.");
  }

  const r = await un<{ id: string }>(
    `insert into commerce.fichiers (mime, largeur_px, hauteur_px, taille, sha256, contenu)
     values ($1,$2,$3,$4,$5,$6) returning id`,
    [mime, info.width, info.height, sortie.length, sha256(sortie), sortie]
  );
  const id = r!.id;
  const j = jeton("fichier", id);
  return {
    id,
    jeton: j,
    largeurPx: info.width,
    hauteurPx: info.height,
    url: `/api/fichiers/${id}?j=${j}`,
  };
}

export const lireFichier = (id: string) =>
  un<{ mime: string; contenu: Buffer; largeur_px: number; hauteur_px: number }>(
    `select mime, contenu, largeur_px, hauteur_px from commerce.fichiers where id=$1`,
    [id]
  );

/** Réponse en flux : échappe au plafond de 4,5 Mo des réponses d'un bloc sur Vercel. */
export function enFlux(b: Buffer): ReadableStream<Uint8Array> {
  let i = 0;
  return new ReadableStream({
    pull(c) {
      if (i >= b.length) return c.close();
      c.enqueue(new Uint8Array(b.subarray(i, i + 262_144)));
      i += 262_144;
    },
  });
}

export function reponseImage(contenu: Buffer, mime: string, telecharger?: string) {
  return new Response(enFlux(contenu), {
    headers: {
      "Content-Type": mime,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, max-age=3600",
      ...(telecharger ? { "Content-Disposition": `attachment; filename="${telecharger}"` } : {}),
    },
  });
}
