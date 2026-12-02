"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import CTAButton from "@/components/ui/CTAButton";
import { useCart } from "@/hooks/useCart";
import { useWebMCPTool } from "@/hooks/useWebMCPTool";
import { trackViewCart } from "@/lib/analytics/gtag";
import { QUANTITE_MAX_BOUTIQUE, formatEuros } from "@/lib/offre/tarif";

export default function CartPage() {
  const { cart, ready, removeFromCart, incrementQuantity, decrementQuantity } = useCart();
  const total = cart.reduce((s, i) => s + Math.round(i.price * 100) * i.quantity, 0);

  const plein = cart.reduce((s, i) => s + i.quantity, 0) >= QUANTITE_MAX_BOUTIQUE;

  const vu = useRef(false);
  useEffect(() => {
    if (vu.current || cart.length === 0) return;
    vu.current = true;
    trackViewCart(cart.map((i) => ({ item_id: i.offre, item_name: i.name, price: i.price, quantity: i.quantity, ...(i.options ? { item_variant: i.options } : {}) })));
  }, [cart]);

  useWebMCPTool({
    name: "list_cart_items",
    description: "Liste les barils du panier : configuration, prix unitaire, quantité et total.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
    execute: () => JSON.stringify({ items: cart.map((i) => ({ id: i.id, name: i.name, options: i.options, unit_price_eur: i.price, quantity: i.quantity })), total_eur: total / 100 }),
  });

  return (
    <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-12 lg:py-16 min-h-[60vh]">
      <h1 className="font-bebas-neue uppercase text-5xl lg:text-7xl leading-[0.9] text-gray-900">Votre panier</h1>
      {!ready ? (
        <div className="mt-10 h-40 rounded-2xl bg-[#f5f0ea] anim-shimmer" />
      ) : cart.length === 0 ? (
        <div className="mt-10">
          <p className="text-gray-600 mb-6">Il est vide pour l&apos;instant.</p>
          <CTAButton href="/configurateur">Composer mon baril</CTAButton>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_380px] gap-10 lg:gap-16 items-start">
          <ul className="border-t border-gray-200">
            {cart.map((i) => (
              <li key={i.id} className="flex flex-wrap min-[360px]:flex-nowrap gap-5 py-6 border-b border-gray-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i.image} alt="" width={128} height={128} className="w-24 h-24 sm:w-32 sm:h-32 rounded-xl object-contain bg-[#f5f0ea] shrink-0" />
                <div className="flex-1 min-w-0 flex flex-col">
                  <div className="flex justify-between gap-4">
                    <p className="font-semibold text-gray-900">{i.name}</p>
                    <p className="font-semibold text-gray-900 whitespace-nowrap">{formatEuros(Math.round(i.price * 100) * i.quantity)}</p>
                  </div>
                  {i.options && <p className="text-sm text-gray-600 mt-1">{i.options}</p>}
                  <details className="text-xs text-gray-600 mt-1"><summary className="cursor-pointer py-1">Référence</summary><span className="break-all select-all">{i.configurationId}</span></details>
                  <div className="mt-auto pt-4 flex items-center justify-between">
                    <div className="inline-flex items-center border border-gray-200 rounded-lg">
                      <button aria-label="Retirer un baril" disabled={i.quantity <= 1} onClick={() => decrementQuantity(i.id)} className="w-11 h-11 disabled:opacity-30">−</button>
                      <span aria-live="polite" className="w-8 text-center">{i.quantity}</span>
                      <button aria-label="Ajouter un baril" disabled={plein} onClick={() => incrementQuantity(i.id)} className="w-11 h-11 disabled:opacity-30">+</button>
                    </div>
                    <button onClick={() => removeFromCart(i.id)} className="text-sm text-gray-600 underline underline-offset-4 hover:text-gray-900 py-3">Supprimer</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <aside className="bg-[#f5f0ea] rounded-2xl p-7 lg:sticky lg:top-24">
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between"><dt className="text-gray-600">Retrait à Longvic, sur rendez-vous</dt><dd>Gratuit</dd></div>
              <div className="flex justify-between items-baseline pt-4 border-t border-black/10"><dt className="text-base text-gray-900">Total</dt><dd className="font-bebas-neue text-4xl text-gray-900">{formatEuros(total)}</dd></div>
            </dl>
            <p className="text-xs text-gray-600 mt-2 mb-6">TVA non applicable, art. 293 B du CGI.</p>
            <CTAButton href="/commande" fullWidth>Commander</CTAButton>
            <p className="text-xs text-gray-600 mt-5 leading-relaxed">Vente locale, autour de Dijon. Nous vérifions votre commune avant tout paiement. Jusqu'à {QUANTITE_MAX_BOUTIQUE} barils par commande. Dès 5 barils avec vos visuels : <Link href="/pro" className="underline underline-offset-2">offre Entreprise</Link>. Monochromes en lot : <Link href="/aide" className="underline underline-offset-2">écrivez-nous</Link>.</p>
          </aside>
        </div>
      )}
    </div>
  );
}
