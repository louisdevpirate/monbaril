"use client";

import Image from "next/image";
import { toast } from "sonner";
import { useEffect, useState, useRef, useCallback } from "react";
import { useFavorites } from "@/hooks/useFavorites";
import { supabase } from "@/lib/supabase/supabaseClient";
import {
  HeartIcon,
  ShareIcon,
} from "@/components/icons/icons";
import Footer from "@/components/sections/Footer";
import ProTeaser from "@/components/sections/ProTeaser";
import ProductCard from "@/components/products/ProductCard";
import Link from "next/link";
import { useWebMCPTool } from "@/hooks/useWebMCPTool";
import AnimatedPrice from "@/components/ui/AnimatedPrice";
import Reveal from "@/components/ui/Reveal";
import Cadre, { type Capture, type PoigneeCadre } from "@/components/configurateur/Cadre";
import EtapeCouleur from "@/components/configurateur/EtapeCouleur";
import EtapeFinition from "@/components/configurateur/EtapeFinition";
import EtapeQuantite from "@/components/configurateur/EtapeQuantite";
import Recapitulatif, { useAjoutPanier } from "@/components/configurateur/Recapitulatif";
import { bornerQuantite } from "@/components/configurateur/etat";
import { chercher, teintesDisponibles } from "@/components/configurateur/couleurs";
import { useConfigurateur, type Configurateur } from "@/components/configurateur/useConfigurateur";
import { FINITION_INFO, finitionsActives, type FinitionId } from "@/lib/offre/produit";
import { MENTION_TVA, PRIX_UNITAIRE, QUANTITE_MAX_BOUTIQUE, formatEuros } from "@/lib/offre/tarif";
import {
  ItemList,
  trackViewItem,
  trackViewItemList,
} from "@/lib/analytics/gtag";

interface Product {
  id: string;
  title: string;
  slug: string;
  price: number;
  image: string;
  description: string;
  categoryid: string;
  categoryId: string;
}

export default function ProductPageClient({
  initialProduct,
  configurable = false,
  children,
}: {
  initialProduct: Product;
  /** Collection monochrome : la couleur RAL et la finition se choisissent ici. */
  configurable?: boolean;
  /** Contenu éditorial rendu côté serveur, inséré avant le bloc professionnels. */
  children?: React.ReactNode;
}) {
  const [product] = useState<Product>(initialProduct);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [isSharing, setIsSharing] = useState(false);
  const { isFavorite, toggleFavorite } = useFavorites();

  // Offre figée : la fiche ne vend que le Monochrome, au prix de la grille.
  const c = useConfigurateur("monochrome");
  const cadre = useRef<PoigneeCadre>(null);
  // La grille officielle, jamais la ligne de la base, pour ce produit.
  const prix = configurable ? PRIX_UNITAIRE.monochrome : product.price;

  const relatedList: ItemList = {
    id: "related_products",
    name: "Produits similaires",
  };

  // Vue de la vitrine « Produits similaires », une fois qu'elle est garnie.
  const relatedSent = useRef<string | null>(null);
  useEffect(() => {
    if (relatedProducts.length === 0 || relatedSent.current === product.id) return;
    relatedSent.current = product.id;
    trackViewItemList(
      relatedList,
      relatedProducts.map((related, index) => ({
        item_id: related.id,
        item_name: related.title,
        price: related.price / 100,
        quantity: 1,
        index,
      }))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [relatedProducts, product.id]);

  // Vue produit — une seule fois par produit affiché, pas à chaque re-rendu
  // ni au double montage du mode strict.
  const viewItemSent = useRef<string | null>(null);
  useEffect(() => {
    if (viewItemSent.current === product.id) return;
    viewItemSent.current = product.id;
    trackViewItem({
      item_id: product.id,
      item_name: product.title,
      price: prix / 100,
      quantity: 1,
      ...(product.categoryid ? { item_category: product.categoryid } : {}),
    });
  }, [product.id, product.title, prix, product.categoryid]);

  // Loupe
  const [isZooming, setIsZooming] = useState(false);
  const [lensPos, setLensPos] = useState({ x: 0, y: 0 });
  const [bgPos, setBgPos] = useState({ x: 0, y: 0 });
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const LENS_SIZE = 250;
  const ZOOM_LEVEL = 2.5;

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const container = imageContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    setContainerSize({ w: rect.width, h: rect.height });
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const lensX = x - LENS_SIZE / 2;
    const lensY = y - LENS_SIZE / 2;
    const bgX = -(x * ZOOM_LEVEL - LENS_SIZE / 2);
    const bgY = -(y * ZOOM_LEVEL - LENS_SIZE / 2);
    setLensPos({ x: lensX, y: lensY });
    setBgPos({ x: bgX, y: bgY });
  }, []);

  // Scroll vers le haut de la page quand le composant se monte
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Charger les produits similaires
  useEffect(() => {
    const fetchRelatedProducts = async () => {
      try {
        const { data, error } = await supabase
          .from("products")
          .select("*")
          .eq("categoryid", product.categoryid)
          .neq("id", product.id)
          .eq("is_active", true)
          .limit(4);

        if (error) {
          console.error(
            "Erreur lors du chargement des produits similaires:",
            error
          );
          return;
        }

        if (data && data.length > 0) {
          setRelatedProducts(data);
          return;
        }

        // Fallback : pas de produit dans la même catégorie,
        // on affiche d'autres produits actifs pour ne pas laisser la section vide.
        const { data: fallback } = await supabase
          .from("products")
          .select("*")
          .neq("id", product.id)
          .eq("is_active", true)
          .limit(4);

        setRelatedProducts(fallback || []);
      } catch (error) {
        console.error(
          "Erreur lors du chargement des produits similaires:",
          error
        );
      }
    };

    fetchRelatedProducts();
  }, [product]);

  useWebMCPTool({
    name: "get_product_info",
    description:
      "Renvoie les informations du produit affiché : titre, description, prix unitaire en euros, teinte RAL et finition choisies, finitions proposées, quantité.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
    execute: () =>
      JSON.stringify({
        title: product.title,
        slug: product.slug,
        description: product.description,
        configurable,
        ...(configurable
          ? {
              price_eur: prix / 100,
              selected_ral: { code: c.ral.code, name: c.ral.name, hex: c.ral.hex },
              selected_finish: c.etat.finition,
              available_finishes: finitionsActives(),
              ral_count: teintesDisponibles().length,
              quantity: c.etat.quantite,
              max_quantity: QUANTITE_MAX_BOUTIQUE,
            }
          : {}),
      }),
  });

  return (
    <div className="min-h-screen bg-white">
      {/* Breadcrumbs */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-10 py-4">
          <nav className="flex" aria-label="Breadcrumb">
            <ol className="flex items-center space-x-2 text-sm font-space-grotesk">
              <li>
                <Link
                  href="/"
                  className="text-gray-400 hover:text-orange-500 transition-colors"
                >
                  Accueil
                </Link>
              </li>
              <li className="text-gray-300">/</li>
              <li>
                <Link
                  href="/categories"
                  className="text-gray-400 hover:text-orange-500 transition-colors"
                >
                  Catégories
                </Link>
              </li>
              <li className="text-gray-300">/</li>
              <li className="text-gray-900 font-medium">{product.title}</li>
            </ol>
          </nav>
        </div>
      </div>

      {/* Main Product Section */}
      <div className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-10 py-10 anim-enter">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
          {/* Product Images */}
          <div className="space-y-4">
            {configurable ? (
              <div className="lg:sticky lg:top-22">
                <Cadre
                  ref={cadre}
                  c={c}
                  className="w-full aspect-[4/5] sm:aspect-square lg:aspect-auto lg:h-[min(46rem,calc(100svh-7rem))] rounded-2xl"
                />
              </div>
            ) : (
            <>
            {/* Main Image */}
            <div
              ref={imageContainerRef}
              className="relative aspect-square bg-[#f5f0ea] rounded-2xl overflow-hidden cursor-crosshair"
              onMouseEnter={() => setIsZooming(true)}
              onMouseLeave={() => setIsZooming(false)}
              onMouseMove={handleMouseMove}
            >
              <Image
                src={product.image}
                alt={product.title}
                fill
                priority
                unoptimized
                sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 720px"
                className="object-cover anim-swap"
              />
              {isZooming && (
                <div
                  className="absolute pointer-events-none rounded-full border-2 border-white shadow-xl overflow-hidden"
                  style={{
                    width: LENS_SIZE,
                    height: LENS_SIZE,
                    left: lensPos.x,
                    top: lensPos.y,
                    backgroundImage: `url(${product.image})`,
                    backgroundSize: `${containerSize.w * ZOOM_LEVEL}px ${containerSize.h * ZOOM_LEVEL}px`,
                    backgroundPosition: `${bgPos.x}px ${bgPos.y}px`,
                    backgroundRepeat: 'no-repeat',
                  }}
                />
              )}
            </div>

            </>
            )}
          </div>

          {/* Product Info */}
          <div className="space-y-6">
            <div>
              <h1 className="text-4xl md:text-5xl font-bold font-bebas-neue uppercase tracking-tight text-gray-900 leading-[0.95]">
                {product.title}
              </h1>
              <p className="mt-3 text-gray-500 text-base leading-relaxed font-space-grotesk max-w-md">
                {product.description}
              </p>
            </div>

            {/* Stats */}
            <div className="flex items-center gap-4 font-space-grotesk">
              <span className="text-sm text-gray-500">Fût acier 200&nbsp;L</span>
              <span className="text-gray-300">•</span>
              <span className="text-sm text-gray-500">Thermolaqué à la commande</span>
            </div>

            {configurable ? (
              <AchatMonochrome c={c} cadre={cadre} />
            ) : (
              <div className="rounded-2xl bg-[#f5f0ea] p-6 font-space-grotesk">
                <p className="text-gray-700 leading-relaxed">
                  Ce modèle ne se commande pas en ligne pour le moment. Composez le vôtre dans le configurateur.
                </p>
                <Link
                  href="/configurateur"
                  className="mt-5 inline-flex rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold px-8 py-4 transition-colors"
                >
                  Composer mon baril
                </Link>
              </div>
            )}

            {/* Interaction Buttons */}
            <div className="flex items-center gap-4 pt-4 border-t border-gray-100 font-space-grotesk">
              <button
                onClick={() => toggleFavorite(product.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors text-sm ${
                  isFavorite(product.id)
                    ? "bg-red-50 text-red-600"
                    : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                }`}
              >
                <HeartIcon className="w-4 h-4" />
                <span>Favoris</span>
              </button>

              <button
                onClick={async () => {
                  if (isSharing) return; // Éviter les clics multiples

                  setIsSharing(true);

                  try {
                    if (navigator.share) {
                      await navigator.share({
                        title: product.title,
                        text: product.description,
                        url: window.location.href,
                      });
                    } else {
                      await navigator.clipboard.writeText(window.location.href);
                      toast.success("Lien copié dans le presse-papiers !");
                    }
                  } catch (error) {
                    // Ne pas traiter l'annulation du partage comme une erreur
                    if (error instanceof Error && error.name === 'AbortError') {
                      // L'utilisateur a annulé le partage, c'est normal
                      return;
                    }

                    console.error("Erreur lors du partage:", error);
                    // Fallback vers la copie dans le presse-papiers
                    try {
                      await navigator.clipboard.writeText(window.location.href);
                      toast.success("Lien copié dans le presse-papiers !");
                    } catch {
                      toast.error("Impossible de partager ou copier le lien");
                    }
                  } finally {
                    setIsSharing(false);
                  }
                }}
                disabled={isSharing}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors text-sm ${
                  isSharing
                    ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                    : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                }`}
              >
                <ShareIcon className="w-4 h-4" />
                <span>{isSharing ? "Partage..." : "Partager"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Détails du produit */}
        <Reveal className="mt-16 max-w-none font-space-grotesk">
          <h3 className="text-lg font-semibold mb-4 text-gray-900">
            Description du produit
          </h3>
          <p className="text-gray-600 leading-relaxed">
            {product.description}
          </p>

          <h3 className="text-lg font-semibold mb-4 mt-8 text-gray-900">
            Caractéristiques
          </h3>
          <ul className="list-disc list-inside text-gray-600 space-y-2">
            <li>Fût métallique 200&nbsp;L d&apos;origine industrielle, décapé et traité antirouille</li>
            <li>Thermolaquage&nbsp;: peinture poudre électrostatique cuite au four — finition mat, brillant ou grainée</li>
            <li>{teintesDisponibles().length} teintes RAL au choix, en finition brillante, mate ou grainée</li>
            <li>Thermolaqué à la commande</li>
          </ul>
        </Reveal>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <div className="mt-16">
            <Reveal>
              <h2 className="text-3xl md:text-4xl font-bold font-bebas-neue uppercase tracking-tight text-gray-900 mb-8">
                Produits similaires
              </h2>
            </Reveal>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {relatedProducts.map((relatedProduct, i) => (
                <Reveal key={relatedProduct.id} delay={i * 80}>
                  <ProductCard
                    product={relatedProduct}
                    list={relatedList}
                    index={i}
                  />
                </Reveal>
              ))}
            </div>
          </div>
        )}
      </div>

      {children}

      <ProTeaser />

      <Footer />
    </div>
  );
}

/** Prix, choix et mise au panier du Monochrome. */
function AchatMonochrome({
  c,
  cadre,
}: {
  c: Configurateur;
  cadre: React.RefObject<PoigneeCadre | null>;
}) {
  const [recap, setRecap] = useState(false);
  const [apercu, setApercu] = useState<Capture | null>(null);
  const ajouter = useAjoutPanier(c);

  useWebMCPTool<{ ral: string }>({
    name: "select_ral",
    description:
      "Choisit la teinte du baril par son code RAL Classic (ex : « RAL 7016 ») ou par son nom français.",
    inputSchema: {
      type: "object",
      properties: { ral: { type: "string", description: "Code RAL à quatre chiffres, ou nom de la teinte" } },
      required: ["ral"],
    },
    execute: ({ ral }) => {
      const [teinte] = chercher(teintesDisponibles(), String(ral));
      if (!teinte) return `Teinte « ${ral} » introuvable ou indisponible.`;
      c.choisirRal(teinte.code);
      return `Teinte choisie : ${teinte.code} ${teinte.name}.`;
    },
  });

  useWebMCPTool<{ finition: string }>({
    name: "select_finish",
    description: "Choisit la finition du thermolaquage.",
    inputSchema: {
      type: "object",
      properties: { finition: { type: "string", enum: finitionsActives() } },
      required: ["finition"],
    },
    execute: ({ finition }) => {
      const f = finitionsActives().find((x) => x === finition) as FinitionId | undefined;
      if (!f) return `Finition « ${finition} » indisponible.`;
      c.choisirFinition(f);
      return `Finition choisie : ${FINITION_INFO[f].label}.`;
    },
  });

  useWebMCPTool<{ quantity: number }>({
    name: "set_quantity",
    description: `Définit la quantité, de 1 à ${QUANTITE_MAX_BOUTIQUE}. Au-delà, la commande relève de l'offre Entreprise (/pro).`,
    inputSchema: {
      type: "object",
      properties: { quantity: { type: "integer", minimum: 1, maximum: QUANTITE_MAX_BOUTIQUE } },
      required: ["quantity"],
    },
    execute: ({ quantity }) => {
      const n = bornerQuantite(quantity);
      c.choisirQuantite(n);
      return `Quantité définie sur ${n}.`;
    },
  });

  useWebMCPTool({
    name: "add_to_cart",
    description:
      "Enregistre la configuration courante (teinte, finition, quantité) et l'ajoute au panier. Le paiement se fait ensuite depuis le panier.",
    inputSchema: { type: "object", properties: {} },
    execute: async () => {
      const cree = await ajouter(cadre.current?.capturer().image ?? null);
      return `Ajouté au panier : ${c.etat.quantite} × Baril Monochrome (${cree.libelle}).`;
    },
  });

  return (
    <>
      <div className="flex items-baseline gap-3">
        <AnimatedPrice
          value={(c.prixUnitaire / 100) * c.etat.quantite}
          className="text-4xl text-gray-900 font-bebas-neue tracking-wide"
        />
        <span className="text-sm text-gray-500 font-space-grotesk font-normal">
          {c.etat.quantite > 1 ? `${formatEuros(c.prixUnitaire)} l'unité. ` : ""}
          {MENTION_TVA}
        </span>
      </div>

      <div className="pt-4 max-w-xl font-normal">
        <EtapeFinition c={c} numero={1} />
        <EtapeCouleur c={c} numero={2} />
        <EtapeQuantite c={c} numero={3} />
      </div>

      <div className="max-w-xl font-space-grotesk">
        <button
          type="button"
          onClick={() => {
            setApercu(cadre.current?.capturer() ?? null);
            setRecap(true);
          }}
          className="w-full py-4 px-6 rounded-xl font-semibold text-white bg-orange-500 hover:bg-orange-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900"
        >
          Vérifier et commander
        </button>
        <p className="mt-4 text-sm font-normal text-gray-600">
          Envie d&apos;y poser un logo ou une image ?{" "}
          <Link
            href={`/configurateur?offre=custom&ral=${c.ral.code.slice(4)}&finition=${c.etat.finition}`}
            className="text-gray-900 font-medium underline decoration-orange-500 decoration-2 underline-offset-4 hover:text-orange-600"
          >
            Passer en Custom, {formatEuros(PRIX_UNITAIRE.custom)}
          </Link>
        </p>
      </div>

      <Recapitulatif c={c} ouvert={recap} apercu={apercu} onFermer={() => setRecap(false)} />
    </>
  );
}
