import "server-only";
import { crc32 } from "node:zlib";

/** Archive ZIP sans compression (les images le sont déjà) : pas de dépendance pour si peu. */
export function zip(fichiers: { nom: string; contenu: Buffer }[]): Buffer {
  const locaux: Buffer[] = [];
  const centraux: Buffer[] = [];
  let pos = 0;
  for (const f of fichiers) {
    const nom = Buffer.from(f.nom, "utf8");
    const crc = crc32(f.contenu);
    const commun = Buffer.alloc(26);
    commun.writeUInt16LE(20, 0);
    commun.writeUInt16LE(0x0800, 2);
    commun.writeUInt16LE(0x21, 8);
    commun.writeUInt32LE(crc, 10);
    commun.writeUInt32LE(f.contenu.length, 14);
    commun.writeUInt32LE(f.contenu.length, 18);
    commun.writeUInt16LE(nom.length, 22);
    const local = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), commun, nom, f.contenu]);
    const fin = Buffer.alloc(14);
    fin.writeUInt32LE(pos, 10);
    centraux.push(Buffer.concat([Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), commun, fin, nom]));
    locaux.push(local);
    pos += local.length;
  }
  const c = Buffer.concat(centraux);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(fichiers.length, 8);
  eocd.writeUInt16LE(fichiers.length, 10);
  eocd.writeUInt32LE(c.length, 12);
  eocd.writeUInt32LE(pos, 16);
  return Buffer.concat([...locaux, c, eocd]);
}
