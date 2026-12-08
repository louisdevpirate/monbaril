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

const SECTORS: Record<string, string> = {
  concession: "Concession auto / moto",
  restauration: "Bar · Restaurant · Hôtel",
  retail: "Retail · Showroom",
  evenementiel: "Événementiel · Salon · PLV",
  bureau: "Bureau · Entreprise",
  autre: "Autre",
};

const QUANTITIES: Record<string, string> = {
  "1-4": "1 à 4 barils",
  "5-9": "5 à 9 barils",
  "10-24": "10 à 24 barils",
  "25-49": "25 à 49 barils",
  "50+": "50 barils et plus",
};

const refus = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

/**
 * Une demande de devis pro n'est pas un message de contact : elle porte une
 * société, un volume et une teinte, et c'est sur ces trois champs que l'atelier
 * décide quoi répondre. On les remonte en tête du mail plutôt que noyés dans un
 * paragraphe libre.
 *
 * Tout ce qui vient du navigateur est borné, validé contre des listes fermées
 * quand c'est possible, échappé, et les liens sont neutralisés.
 */
export async function POST(req: Request) {
  const ip = ipDe(req);
  if (tropDeDemandes(`pro:${ip}`, 5, 60 * 60 * 1000)) {
    return refus("Trop de demandes envoyées. Réessayez dans une heure ou écrivez à contact@monbaril.fr.", 429);
  }

  const b = await lireCorps(req);
  if (!b) return refus("Requête illisible.");
  if (robot(b)) return NextResponse.json({ ok: true });

  const company = texte(b.company, 120);
  const name = texte(b.name, 100);
  const email = texte(b.email, 254).toLowerCase();
  const phone = texte(b.phone, 30);
  const sector = texte(b.sector, 20);
  const quantity = texte(b.quantity, 10);
  const ral = texte(b.ral, 60);
  const deadline = texte(b.deadline, 120);
  const message = texte(b.message, 3000, true);
  const logo = b.logo === true;

  if (company.length < 2 || name.length < 2 || !email || !sector || !quantity) {
    return refus("Champs manquants.");
  }
  if (!EMAIL.test(email)) return refus("Adresse email invalide.");
  if (!Object.hasOwn(SECTORS, sector)) return refus("Secteur invalide.");
  if (!Object.hasOwn(QUANTITIES, quantity)) return refus("Volume invalide.");
  if (phone && !/^[+0-9 ().-]{6,30}$/.test(phone)) return refus("Numéro de téléphone invalide.");
  if (identiteSuspecte(company) || identiteSuspecte(name)) {
    return refus("La société et le nom ne peuvent contenir ni lien ni adresse.");
  }
  if (identiteSuspecte(ral) || identiteSuspecte(deadline)) return refus("Champ invalide.");

  const liens = compterLiens(message);
  if (liens > 2) return NextResponse.json({ ok: true });
  if (tropDeDemandes(`pro-dest:${email}`, 3, 60 * 60 * 1000)) {
    return refus("Trop de demandes envoyées. Réessayez dans une heure.", 429);
  }

  const aVerifier = liens > 0;
  const sectorLabel = SECTORS[sector];
  const quantityLabel = QUANTITIES[quantity];
  const corps = desamorcer(message);
  const tel = phone.replace(/[^+0-9]/g, "");

  const row = (label: string, value: string) =>
    value
      ? `<tr><td style="padding:8px 0;color:#6b7280;width:150px">${label}</td><td style="padding:8px 0">${value}</td></tr>`
      : "";

  const alerte = aVerifier
    ? `<div style="background:#fef2f2;border:1px solid #fecaca;color:#991b1b;border-radius:8px;padding:12px 16px;margin-bottom:20px;font-size:14px">
        <strong>À vérifier :</strong> le message contient un lien (neutralisé ci-dessous). Ne l'ouvrez pas sans être sûr de l'expéditeur.
      </div>`
    : "";

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#333">
      <div style="background:#111827;padding:24px 32px;border-radius:8px 8px 0 0">
        <h1 style="margin:0;color:#fff;font-size:22px">Demande de devis PRO — MonBaril™</h1>
        <p style="margin:6px 0 0;color:#f97316;font-size:14px;font-weight:600">${esc(quantityLabel)} · ${esc(sectorLabel)}</p>
      </div>
      <div style="padding:32px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px">
        ${alerte}
        <table style="width:100%;border-collapse:collapse;margin-bottom:24px">
          ${row("Société", `<strong>${esc(company)}</strong>`)}
          ${row("Contact", esc(name))}
          ${row("Email", esc(email))}
          ${row("Téléphone", tel ? `<a href="tel:${esc(tel)}" style="color:#f97316">${esc(phone)}</a>` : "")}
          ${row("Secteur", esc(sectorLabel))}
          ${row("Volume", `<strong>${esc(quantityLabel)}</strong>`)}
          ${row("Teinte RAL", esc(ral))}
          ${row("Marquage logo", logo ? "Oui — logo à récupérer auprès du client" : "Non")}
          ${row("Échéance", esc(deadline))}
        </table>
        ${
          corps
            ? `<div style="background:#f9fafb;border-radius:8px;padding:20px;white-space:pre-wrap;font-size:15px;line-height:1.6">${esc(corps)}</div>`
            : ""
        }
        <p style="margin-top:24px;font-size:13px;color:#9ca3af">Répondre directement à cet email pour joindre ${esc(name)} (${esc(company)}).</p>
      </div>
    </div>
  `;

  const lignes = [
    aVerifier ? "À VÉRIFIER : le message contient un lien (neutralisé).\n" : "",
    `Société : ${company}`,
    `Contact : ${name}`,
    `Email : ${email}`,
    phone ? `Téléphone : ${phone}` : "",
    `Secteur : ${sectorLabel}`,
    `Volume : ${quantityLabel}`,
    ral ? `Teinte RAL : ${ral}` : "",
    `Marquage logo : ${logo ? "oui" : "non"}`,
    deadline ? `Échéance : ${deadline}` : "",
    corps ? `\n${corps}` : "",
  ].filter(Boolean);

  const res = await envoyer({
    from: "MonBaril Pro <noreply@monbaril.fr>",
    replyTo: email,
    sujet: `${aVerifier ? "[À VÉRIFIER] " : ""}[PRO] ${quantityLabel} — ${company} (${sectorLabel})`,
    html,
    texte: lignes.join("\n"),
  });

  if (!res.ok) {
    console.error("Resend error:", res.status, await res.text().catch(() => ""));
    return refus("Erreur lors de l'envoi.", 500);
  }

  return NextResponse.json({ ok: true });
}
