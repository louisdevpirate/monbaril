import "server-only";
import sharp from "sharp";
import { configurationSchema, controler, libelleConfiguration, type Configuration } from "@/lib/offre/configuration";
import { PRIX_UNITAIRE } from "@/lib/offre/tarif";
import { q, transaction, un } from "./db";
import { ErreurMetier, UUID } from "./http";
import { jetonValide, sha256 } from "./jetons";

export interface ConfigurationRow {
  id: string;
  version: number;
  offre: Configuration["offre"];
  donnees: Configuration;
  prix_unitaire: number;
  libelle: string;
  avertissements: { message: string }[];
}

export const COLONNES_CONFIG = "id, version, offre, donnees, prix_unitaire, libelle, avertissements";

async function nettoyerApercu(dataUrl: unknown): Promise<Buffer | null> {
  if (typeof dataUrl !== "string") return null;
  const m = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || m[1].length > 560_000) return null;
  try {
    return await sharp(Buffer.from(m[1], "base64"), { limitInputPixels: 8_000_000 })
      .resize(900, 900, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#f5f0ea" })
      .jpeg({ quality: 82 })
      .toBuffer();
  } catch {
    return null; // l'aperçu est un confort : son absence ne bloque pas une commande
  }
}

export async function creerConfiguration(corps: unknown): Promise<{ ligne: ConfigurationRow; avertissements: { message: string }[] }> {
  const c = (corps ?? {}) as Record<string, unknown>;
  const analyse = configurationSchema.safeParse(c.configuration);
  if (!analyse.success) {
    throw new ErreurMetier(422, "Configuration invalide.", {
      erreurs: analyse.error.issues.map((i) => ({ code: "format", message: `${i.path.join(".")} : ${i.message}` })),
    });
  }
  const config = analyse.data;

  // Un fichier n'est utilisable que par celui qui détient son jeton.
  const preuves = Array.isArray(c.fichiers) ? (c.fichiers as { id?: unknown; jeton?: unknown }[]) : [];
  const ids: string[] = [];
  for (const v of config.visuels) {
    const p = preuves.find((x) => x?.id === v.fichierId);
    if (!p || typeof p.jeton !== "string" || !UUID.test(v.fichierId) || !jetonValide("fichier", v.fichierId, p.jeton)) {
      throw new ErreurMetier(422, "Visuel non autorisé.", {
        erreurs: [{ code: "fichier", zone: v.zone, message: "Visuel introuvable : importez-le à nouveau." }],
      });
    }
    ids.push(v.fichierId);
  }
  const fichiers = ids.length
    ? await q<{ id: string; largeur_px: number; hauteur_px: number }>(
        `select id, largeur_px, hauteur_px from commerce.fichiers where id = any($1::uuid[])`,
        [ids]
      )
    : [];

  const verdict = controler(
    config,
    fichiers.map((f) => ({ id: f.id, largeurPx: f.largeur_px, hauteurPx: f.hauteur_px }))
  );
  if (verdict.erreurs.length) {
    throw new ErreurMetier(422, verdict.erreurs[0].message, { erreurs: verdict.erreurs });
  }

  const apercu = await nettoyerApercu(c.apercu);
  const ligne = await transaction(async (tx) => {
    if (ids.length) await tx.query(`update commerce.fichiers set utilise = true where id = any($1::uuid[])`, [ids]);
    const r = await tx.query<ConfigurationRow>(
      `insert into commerce.configurations (version, offre, donnees, empreinte, prix_unitaire, libelle, avertissements, apercu)
       values ($1,$2,$3,$4,$5,$6,$7,$8) returning ${COLONNES_CONFIG}`,
      [
        config.version,
        config.offre,
        JSON.stringify(config),
        sha256(JSON.stringify(config)),
        PRIX_UNITAIRE[config.offre],
        libelleConfiguration(config),
        JSON.stringify(verdict.avertissements),
        apercu,
      ]
    );
    return r.rows[0];
  });
  return { ligne, avertissements: verdict.avertissements };
}

export const lireConfiguration = (id: string) =>
  un<ConfigurationRow>(`select ${COLONNES_CONFIG} from commerce.configurations where id=$1`, [id]);

export const apercuUrl = (id: string) => `/api/configurations/${id}/apercu`;
