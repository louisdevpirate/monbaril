import "server-only";
import Stripe from "stripe";
import { ErreurMetier } from "./http";

let client: Stripe | null = null;

export function stripe(): Stripe {
  if (client) return client;
  const cle = process.env.STRIPE_SECRET_KEY;
  if (!cle) throw new Error("STRIPE_SECRET_KEY manquante");
  // Serveur Stripe simulé : tests automatiques uniquement, jamais avec une clé réelle.
  const bouchon = process.env.STRIPE_BOUCHON_PORT;
  client = new Stripe(cle, {
    apiVersion: "2024-04-10" as Stripe.LatestApiVersion,
    maxNetworkRetries: 2,
    timeout: 15_000,
    ...(bouchon && cle.startsWith("sk_test_")
      ? { host: "127.0.0.1", port: Number(bouchon), protocol: "http" as const }
      : {}),
  });
  return client;
}

const cleDeTest = () => /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "");
/** Tout ce qui n'est pas explicitement une clé de test est traité comme réel. */
export const paiementReel = () => !cleDeTest();

/**
 * Interrupteur du fondateur : avec une clé réelle, aucune commande n'est
 * encaissée tant que VENTE_OUVERTE=1 n'a pas été posé (Master Spec §82).
 */
export function exigerVenteOuverte() {
  // Une clé de test en production ferait fabriquer des barils payés avec 4242.
  const testEnProduction = cleDeTest() && process.env.VERCEL_ENV === "production";
  if (testEnProduction || (paiementReel() && process.env.VENTE_OUVERTE !== "1")) {
    throw new ErreurMetier(503, "La boutique ouvre très bientôt. Laissez-nous votre adresse pour être prévenu.", {
      code: "vente_fermee",
    });
  }
}
