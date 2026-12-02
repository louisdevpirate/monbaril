"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AnalyticsItem, trackAddToCart, trackRemoveFromCart } from "@/lib/analytics/gtag";
import { PRIX_UNITAIRE, QUANTITE_MAX_BOUTIQUE, type OffreId } from "@/lib/offre/tarif";

/**
 * Le panier ne fait que pointer vers des configurations enregistrées côté
 * serveur. Le prix affiché vient de la grille ; celui qui est encaissé est
 * recalculé au moment de la commande.
 */
export interface CartItem {
  /** Clé de ligne : `cfg::<configuration>`. */
  id: string;
  configurationId: string;
  offre: OffreId;
  name: string;
  options?: string;
  image: string;
  price: number;
  quantity: number;
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, "quantity"> & { quantity?: number }) => Promise<boolean>;
  removeFromCart: (id: string, silencieux?: boolean) => Promise<void>;
  clearCart: () => Promise<void>;
  incrementQuantity: (id: string) => Promise<boolean>;
  decrementQuantity: (id: string) => Promise<boolean>;
  /** Faux tant que le panier enregistré n'a pas été relu. */
  ready: boolean;
  loading: boolean;
}

const CLE = "monbaril:panier:v2";
const CartContext = createContext<CartContextType | undefined>(undefined);

const item = (i: Omit<CartItem, "quantity">, quantity: number): AnalyticsItem => ({
  item_id: i.offre,
  item_name: i.name,
  price: i.price,
  quantity,
  ...(i.options ? { item_variant: i.options } : {}),
});

const valide = (x: unknown): x is CartItem => {
  const i = x as CartItem;
  return !!i && typeof i.id === "string" && typeof i.configurationId === "string" && Object.hasOwn(PRIX_UNITAIRE, i.offre) && Number.isInteger(i.quantity) && i.quantity > 0;
};

const MESSAGE_MAX = `Jusqu'à ${QUANTITE_MAX_BOUTIQUE} barils par commande. Dès 5 barils avec vos visuels, voyez l'offre Entreprise.`;

export const CartProvider = ({ children }: { children: React.ReactNode }) => {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const ref = useRef<CartItem[]>([]);

  useEffect(() => {
    try {
      const l = JSON.parse(localStorage.getItem(CLE) ?? "[]");
      if (Array.isArray(l)) {
        ref.current = l.filter(valide).map((i) => ({ ...i, price: PRIX_UNITAIRE[i.offre] / 100 }));
        setCart(ref.current);
      }
      // L'ancien panier ne portait pas de configuration vérifiable.
      localStorage.removeItem("cart");
    } catch {
      /* stockage indisponible : le panier vit en mémoire */
    }
    setReady(true);
  }, []);

  const poser = useCallback((l: CartItem[]) => {
    ref.current = l;
    setCart(l);
    try {
      localStorage.setItem(CLE, JSON.stringify(l));
    } catch {
      /* idem */
    }
  }, []);

  const total = () => ref.current.reduce((s, i) => s + i.quantity, 0);

  const addToCart: CartContextType["addToCart"] = useCallback(
    async (n) => {
      const qte = n.quantity ?? 1;
      if (!n.configurationId) {
        toast.error("Composez d'abord votre baril.");
        return false;
      }
      if (total() + qte > QUANTITE_MAX_BOUTIQUE) {
        toast.error(MESSAGE_MAX);
        return false;
      }
      const ex = ref.current.find((i) => i.id === n.id);
      poser(ex ? ref.current.map((i) => (i.id === n.id ? { ...i, quantity: i.quantity + qte } : i)) : [...ref.current, { ...n, quantity: qte }]);
      trackAddToCart(item(n, qte));
      toast.success("Ajouté au panier");
      return true;
    },
    [poser]
  );

  const removeFromCart = useCallback(
    async (id: string, silencieux = false) => {
      const i = ref.current.find((x) => x.id === id);
      poser(ref.current.filter((x) => x.id !== id));
      if (i && !silencieux) trackRemoveFromCart(item(i, i.quantity));
    },
    [poser]
  );

  const clearCart = useCallback(async () => poser([]), [poser]);

  const incrementQuantity = useCallback(
    async (id: string) => {
      const i = ref.current.find((x) => x.id === id);
      if (!i) return false;
      if (total() >= QUANTITE_MAX_BOUTIQUE) {
        toast.error(MESSAGE_MAX);
        return false;
      }
      poser(ref.current.map((x) => (x.id === id ? { ...x, quantity: x.quantity + 1 } : x)));
      trackAddToCart(item(i, 1));
      return true;
    },
    [poser]
  );

  const decrementQuantity = useCallback(
    async (id: string) => {
      const i = ref.current.find((x) => x.id === id);
      if (!i || i.quantity <= 1) return false;
      poser(ref.current.map((x) => (x.id === id ? { ...x, quantity: x.quantity - 1 } : x)));
      trackRemoveFromCart(item(i, 1));
      return true;
    },
    [poser]
  );

  const valeur = useMemo(
    () => ({ cart, addToCart, removeFromCart, clearCart, incrementQuantity, decrementQuantity, ready, loading: false }),
    [cart, addToCart, removeFromCart, clearCart, incrementQuantity, decrementQuantity, ready]
  );
  return <CartContext.Provider value={valeur}>{children}</CartContext.Provider>;
};

export const useCartContext = () => {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCartContext must be used within a CartProvider");
  return c;
};
