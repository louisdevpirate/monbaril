import { NextResponse } from "next/server";
import {
  EMAIL,
  compterLiens,
  desamorcer,
  envoyer,
  esc,
  identiteSuspecte,
  ipDe,
  lireCorps,
  robot,
  texte,
  tropDeDemandes,
} from "@/lib/formulaires";

const SUBJECTS: Record<string, string> = {
  question: "Question générale",
  commande: "Problème de commande",
  livraison: "Question livraison",
  retour: "Retour / Échange",
  autre: "Autre",
};

const refus = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export async function POST(req: Request) {
  const ip = ipDe(req);
  if (tropDeDemandes(`contact:${ip}`, 5, 60 * 60 * 1000)) {
    return refus("Trop de messages envoyés. Réessayez dans une heure ou écrivez à contact@monbaril.fr.", 429);
  }

  const b = await lireCorps(req);
  if (!b) return refus("Requête illisible.");

  // Un robot croit avoir réussi : il ne réessaiera pas autrement.
  if (robot(b)) return NextResponse.json({ ok: true });

  const name = texte(b.name, 100);
  const email = texte(b.email, 254).toLowerCase();
  const subject = texte(b.subject, 20);
  const message = texte(b.message, 4000, true);

  if (name.length < 2 || !email || !subject || message.length < 5) return refus("Champs manquants.");
  if (!EMAIL.test(email)) return refus("Adresse email invalide.");
  if (!Object.hasOwn(SUBJECTS, subject)) return refus("Sujet invalide.");
  if (identiteSuspecte(name)) return refus("Le nom ne peut contenir ni lien ni adresse.");

  const liens = compterLiens(message);
  // Au-delà de deux liens, c'est de la publicité : on l'écarte sans prévenir.
  if (liens > 2) return NextResponse.json({ ok: true });
  if (tropDeDemandes(`contact-dest:${email}`, 3, 60 * 60 * 1000)) {
    return refus("Trop de messages envoyés. Réessayez dans une heure.", 429);
  }

  const aVerifier = liens > 0;
  const subjectLabel = SUBJECTS[subject];
  const corps = desamorcer(message);

  const alerte = aVerifier
    ? `<div style="background:#fef2f2;border:1px solid #fecaca;color:#991b1b;border-radius:8px;padding:12px 16px;margin-bottom:20px;font-size:14px">
        <strong>À vérifier :</strong> ce message contient un lien (neutralisé ci-dessous). Ne l'ouvrez pas sans être sûr de l'expéditeur.
      </div>`
    : "";

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#333">
      <div style="background:#f97316;padding:24px 32px;border-radius:8px 8px 0 0">
        <h1 style="margin:0;color:#fff;font-size:22px">Nouveau message — MonBaril™</h1>
      </div>
      <div style="padding:32px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px">
        ${alerte}
        <table style="width:100%;border-collapse:collapse;margin-bottom:24px">
          <tr><td style="padding:8px 0;color:#6b7280;width:120px">Nom</td><td style="padding:8px 0;font-weight:600">${esc(name)}</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280">Email</td><td style="padding:8px 0">${esc(email)}</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280">Sujet</td><td style="padding:8px 0">${esc(subjectLabel)}</td></tr>
        </table>
        <div style="background:#f9fafb;border-radius:8px;padding:20px;white-space:pre-wrap;font-size:15px;line-height:1.6">${esc(corps)}</div>
        <p style="margin-top:24px;font-size:13px;color:#9ca3af">Répondre directement à cet email pour contacter ${esc(name)}.</p>
      </div>
    </div>
  `;

  const res = await envoyer({
    from: "MonBaril Contact <noreply@monbaril.fr>",
    replyTo: email,
    sujet: `${aVerifier ? "[À VÉRIFIER] " : ""}[Contact] ${subjectLabel} — ${name}`,
    html,
    texte: `${aVerifier ? "À VÉRIFIER : ce message contient un lien (neutralisé).\n\n" : ""}Nom : ${name}\nEmail : ${email}\nSujet : ${subjectLabel}\n\n${corps}`,
  });

  if (!res.ok) {
    console.error("Resend error:", res.status, await res.text().catch(() => ""));
    return refus("Erreur lors de l'envoi.", 500);
  }

  return NextResponse.json({ ok: true });
}
