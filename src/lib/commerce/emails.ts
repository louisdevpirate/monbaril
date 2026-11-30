import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { q, un, type Tx } from "./db";

/**
 * Boîte d'envoi. Un e-mail est d'abord écrit en base, dans la transaction qui
 * le justifie, avec une clé unique : rejouer un webhook ou une tâche ne
 * réexpédie jamais. L'envoi se fait ensuite, avec reprises espacées.
 */
export interface Message {
  cle: string;
  destinataire: string;
  sujet: string;
  titre: string;
  paragraphes: string[];
  lien?: { libelle: string; url: string };
  liste?: [string, string][];
  repondreA?: string;
  commandeId?: string;
  /** Part plus tard, et seulement si la commande n'est toujours pas payée. */
  siImpayeeDans?: number;
}

/** Prénom sûr pour une salutation : un nom saisi ne doit pas pouvoir glisser un lien. */
export function bonjour(nom: string): string {
  const p = nom.trim().split(/\s+/)[0] ?? "";
  return /^[\p{L}][\p{L}'’-]{0,29}$/u.test(p) ? `Bonjour ${p},` : "Bonjour,";
}

export const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const CONTACT = "contact@monbaril.fr";
export const emailGestion = () => process.env.GESTION_EMAIL ?? CONTACT;
export const emailAtelier = () => process.env.ATELIER_EMAIL ?? emailGestion();

function rendre(m: Message) {
  const liste = m.liste?.length
    ? `<table role="presentation" width="100%" style="border-collapse:collapse;margin:24px 0;border-top:1px solid #e7e0d6">${m.liste
        .map(
          ([k, v]) =>
            `<tr><td style="padding:12px 12px 12px 0;border-bottom:1px solid #e7e0d6;color:#8a8178;font-size:13px;vertical-align:top;width:38%">${esc(k)}</td><td style="padding:12px 0;border-bottom:1px solid #e7e0d6;font-size:15px;color:#161412">${esc(v)}</td></tr>`
        )
        .join("")}</table>`
    : "";
  const bouton = m.lien
    ? `<p style="margin:28px 0"><a href="${esc(m.lien.url)}" style="background:#f97316;color:#fff;text-decoration:none;font-weight:600;padding:14px 26px;border-radius:10px;display:inline-block">${esc(m.lien.libelle)}</a></p>`
    : "";
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#f5f0ea;font-family:'Space Grotesk',Helvetica,Arial,sans-serif;color:#161412"><div style="max-width:600px;margin:0 auto;padding:32px 16px"><p style="margin:0 0 20px;font-size:18px;font-weight:700;letter-spacing:.02em">MonBaril<span style="color:#f97316">™</span></p><div style="background:#fff;border-radius:16px;padding:36px 32px"><h1 style="margin:0 0 20px;font-size:26px;line-height:1.15;font-weight:700">${esc(m.titre)}</h1>${m.paragraphes
    .map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6">${esc(p)}</p>`)
    .join("")}${liste}${bouton}</div><p style="margin:20px 4px 0;font-size:12px;line-height:1.6;color:#8a8178">MonBaril — Longvic (21) · Une question ? Répondez à cet e-mail ou écrivez à ${CONTACT}.</p></div></body></html>`;
  const texte = [
    m.titre,
    "",
    ...m.paragraphes,
    "",
    ...(m.liste ?? []).map(([k, v]) => `${k} : ${v}`),
    ...(m.lien ? ["", `${m.lien.libelle} : ${m.lien.url}`] : []),
    "",
    `MonBaril — ${CONTACT}`,
  ].join("\n");
  return { html, texte };
}

const sansSautDeLigne = (s: string) => s.replace(/[\r\n]+/g, " ").slice(0, 180);

export async function mettreEnFile(tx: Tx, m: Message): Promise<void> {
  const { html, texte } = rendre(m);
  await tx.query(
    `insert into commerce.emails (cle, destinataire, sujet, html, texte, repondre_a, commande_id, condition, prochain_essai)
     values ($1,$2,$3,$4,$5,$6,$7,$8,now()+make_interval(mins => $9)) on conflict (cle) do nothing`,
    [m.cle, m.destinataire, sansSautDeLigne(m.sujet), html, texte, m.repondreA ?? CONTACT, m.commandeId ?? null, m.siImpayeeDans ? "impayee" : null, m.siImpayeeDans ?? 0]
  );
}

interface EmailRow {
  id: string;
  cle: string;
  destinataire: string;
  sujet: string;
  html: string;
  texte: string;
  repondre_a: string | null;
  tentatives: number;
  condition: "impayee" | null;
  commande_id: string | null;
}

/**
 * `resend` en production. Ailleurs, rien ne part vers l'extérieur : le message
 * est déposé dans un dossier (EMAIL_DOSSIER) ou simplement marqué comme traité.
 */
function transport(): "resend" | "dossier" | "muet" {
  const choix = process.env.EMAIL_TRANSPORT;
  if (choix === "resend" || choix === "dossier" || choix === "muet") return choix;
  return process.env.VERCEL_ENV === "production" ? "resend" : "muet";
}

async function expedier(e: EmailRow): Promise<void> {
  const t = transport();
  if (t === "dossier") {
    const d = process.env.EMAIL_DOSSIER ?? "/tmp/monbaril-emails";
    await mkdir(d, { recursive: true });
    const base = path.join(d, e.cle.replace(/[^a-z0-9_-]+/gi, "_"));
    await writeFile(`${base}.html`, `<!-- À: ${e.destinataire} | ${e.sujet} -->\n${e.html}`);
    await writeFile(`${base}.txt`, `À: ${e.destinataire}\nObjet: ${e.sujet}\n\n${e.texte}`);
    return;
  }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      // Resend déduplique sur 24 h : un envoi dont la réponse s'est perdue
      // ne part pas deux fois.
      "Idempotency-Key": e.id,
    },
    body: JSON.stringify({
      from: "MonBaril <noreply@monbaril.fr>",
      to: [e.destinataire],
      reply_to: e.repondre_a ?? CONTACT,
      subject: e.sujet,
      html: e.html,
      text: e.texte,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

const ESSAIS_MAX = 8;

/** Vide la boîte d'envoi. Sûr en parallèle : chaque ligne est réservée avant l'envoi. */
export async function traiterEnvois(max = 20): Promise<{ envoyes: number; echecs: number }> {
  const bilan = { envoyes: 0, echecs: 0 };
  // Hors production, on ne réserve rien : une préversion branchée sur la vraie
  // base ne doit pas consommer les e-mails de vrais clients.
  if (transport() === "muet") return bilan;
  for (let i = 0; i < max; i++) {
    const e = await un<EmailRow>(
      `update commerce.emails set etat='envoi', tentatives=tentatives+1, prochain_essai=now()+interval '5 minutes'
       where id = (select id from commerce.emails
                   where etat in ('a_envoyer','envoi') and prochain_essai <= now()
                   order by prochain_essai limit 1 for update skip locked)
       returning id, cle, destinataire, sujet, html, texte, repondre_a, tentatives, condition, commande_id`
    );
    if (!e) break;
    if (e.condition === "impayee") {
      // Sans objet si la commande est payée, ou si la personne a payé depuis
      // une autre commande (retour arrière puis nouveau panier).
      const encore = await un(
        `select 1 x from commerce.commandes c where c.id=$1 and c.etat='attente_paiement' and not exists
          (select 1 from commerce.commandes p where lower(p.email)=lower(c.email) and p.paye_le is not null and p.cree_le >= c.cree_le - interval '1 day')`,
        [e.commande_id]
      );
      if (!encore) {
        await q(`update commerce.emails set etat='sans_objet' where id=$1`, [e.id]);
        continue;
      }
    }
    try {
      await expedier(e);
      await q(`update commerce.emails set etat='envoye', envoye_le=now(), erreur=null where id=$1`, [e.id]);
      bilan.envoyes++;
    } catch (x) {
      bilan.echecs++;
      const msg = x instanceof Error ? x.message.slice(0, 300) : "inconnue";
      if (e.tentatives >= ESSAIS_MAX) {
        await q(`update commerce.emails set etat='abandon', erreur=$2 where id=$1`, [e.id, msg]);
        await q(
          `insert into commerce.incidents (cle, gravite, titre, details) values ($1,'attention',$2,$3) on conflict do nothing`,
          [`email:${e.id}`, "Un e-mail n'a pas pu partir", { cle: e.cle, erreur: msg }]
        );
      } else {
        await q(
          `update commerce.emails set etat='a_envoyer', erreur=$2, prochain_essai=now()+make_interval(mins => $3) where id=$1`,
          [e.id, msg, Math.min(720, 2 ** e.tentatives)]
        );
      }
    }
  }
  return bilan;
}
