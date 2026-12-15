"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  Search,
  Sparkles,
  CheckCircle2,
  X,
  Plus,
  Minus,
  Trash2,
  ShieldCheck,
  Truck,
  ArrowRight,
  SlidersHorizontal,
  PackageCheck,
  CreditCard,
  Building2,
  Smartphone,
  User,
  Lock,
  Shield,
  Package,
} from "lucide-react";
import type { CartItem, ProductDTO } from "@/lib/types";
import { useAppPreferences } from "./AppPreferencesProvider";
import ThemeLangToggle from "./ThemeLangToggle";

interface StoreSettings {
  storeName: string;
  tagline: string;
  currency: string;
  shippingFlatRate: number;
  whatsappNumber: string;
}

interface StorefrontClientProps {
  initialProducts: ProductDTO[];
  settings: StoreSettings;
}

const ECUADOR_CITIES = [
  "Quito",
  "Guayaquil",
  "Cuenca",
  "Ambato",
  "Manta",
  "Loja",
  "Machala",
  "Ibarra",
  "Santo Domingo",
  "Retiro en Showroom",
];

export default function StorefrontClient({
  initialProducts,
  settings,
}: StorefrontClientProps) {
  const { t } = useAppPreferences();
  const router = useRouter();

  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedSize, setSelectedSize] = useState("ALL");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<"cart" | "checkout" | "success">("cart");
  const [detailProduct, setDetailProduct] = useState<ProductDTO | null>(null);

  // Modal de Login integrado en la tienda (un solo link: usavibes.com.pe)
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginEmail, setLoginEmail] = useState("admin@usavibes.com");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  async function handleStoreLogin(targetEmail: string, targetPassword: string) {
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Credenciales incorrectas.");
        return;
      }
      setLoginOpen(false);
      router.push("/admin");
      router.refresh();
    } catch {
      setLoginError("Error de conexión al iniciar sesión.");
    } finally {
      setLoginLoading(false);
    }
  }

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [shippingCity, setShippingCity] = useState("Quito");
  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"PAYPHONE" | "TARJETA_ONLINE" | "TRANSFERENCIA">("PAYPHONE");
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState<{
    orderNumber: string;
    totalUsd: number;
    archivedCount: number;
  } | null>(null);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(products.map((p) => p.category)));
    return ["ALL", ...cats];
  }, [products]);

  const sizes = useMemo(() => {
    const sz = Array.from(new Set(products.map((p) => p.size)));
    return ["ALL", ...sz];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (p.status !== "ACTIVO" || p.stock <= 0) return false;
      if (selectedCategory !== "ALL" && p.category !== selectedCategory) return false;
      if (selectedSize !== "ALL" && p.size !== selectedSize) return false;
      if (search.trim()) {
        const hay = `${p.title} ${p.brand} ${p.color} ${p.material} ${p.sku} ${p.category}`.toLowerCase();
        if (!hay.includes(search.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [products, selectedCategory, selectedSize, search]);

  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);
  const cartSubtotal = cart.reduce((acc, i) => acc + i.priceUsd * i.quantity, 0);
  const shippingUsd =
    shippingCity === "Retiro en Showroom" || cartSubtotal >= 150 || cart.length === 0
      ? 0
      : settings.shippingFlatRate;
  const cartTotal = cartSubtotal + shippingUsd;

  function addToCart(product: ProductDTO) {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          title: product.title,
          brand: product.brand,
          size: product.size,
          color: product.color,
          priceUsd: product.salePriceUsd,
          imageUrl: product.enhancedImageUrl || product.originalImageUrl,
          quantity: 1,
          maxStock: product.stock,
        },
      ];
    });
    setCheckoutStep("cart");
  }

  function updateQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.productId !== productId) return i;
          const next = i.quantity + delta;
          if (next <= 0) return null;
          return { ...i, quantity: Math.min(next, i.maxStock) };
        })
        .filter((x): x is CartItem => x !== null)
    );
  }

  function removeFromCart(productId: string) {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }

  async function refreshPublicCatalog() {
    const res = await fetch("/api/products?publicOnly=true", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setProducts(data.products);
    }
  }

  async function handleCompleteCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!customerName.trim()) {
      setCheckoutError("Ingresa tu nombre completo.");
      return;
    }
    setSubmitting(true);
    setCheckoutError(null);

    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "ECOMMERCE",
          paymentMethod,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          shippingCity,
          shippingAddress: shippingAddress.trim() || undefined,
          shippingUsd,
          items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setCheckoutError(data.error || "No se pudo completar el pedido.");
        setSubmitting(false);
        return;
      }

      setOrderSuccess({
        orderNumber: data.order.orderNumber,
        totalUsd: data.order.totalUsd,
        archivedCount: data.archivedProducts?.length ?? 0,
      });
      setCart([]);
      setCheckoutStep("success");
      await refreshPublicCatalog();
    } catch {
      setCheckoutError("Error de conexión al procesar tu compra.");
    } finally {
      setSubmitting(false);
    }
  }

  const featuredProducts = products.filter((p) => p.status === "ACTIVO" && p.stock > 0).slice(0, 3);

  return (
    <div className="min-h-dvh flex flex-col text-[#141413] dark:text-[#F5F5F4] pb-20 sm:pb-0">
      {/* Compact Mobile-Friendly Announcement Strip */}
      <div className="bg-gradient-to-r from-[#141413] via-[#1F2937] to-[#0F766E] dark:from-[#0F172A] dark:via-[#1E1B4B] dark:to-[#0F766E] text-[#FFFBF5] text-[10px] sm:text-[11px] tracking-[0.12em] uppercase py-2 px-3 text-center truncate">
        <span>{settings.tagline}</span>
        <span className="hidden md:inline text-white/40 mx-3">•</span>
        <span className="hidden md:inline text-[#FDE68A]">{t("freeShippingNote")}</span>
      </div>

      {/* Main Header (optimized for 360px+ smartphones) */}
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-[#0B0F1A]/85 backdrop-blur-xl border-b border-[#E8E0D5]/80 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-6 min-w-0">
            <Link href="/" className="group flex flex-col min-w-0">
              <span className="font-serif text-xl sm:text-3xl font-semibold tracking-[0.12em] leading-none truncate">
                {settings.storeName}
              </span>
              <span className="text-[9px] sm:text-[10px] tracking-[0.18em] uppercase text-[#78716C] dark:text-[#A1A1AA] mt-0.5 truncate">
                {t("usCurated")}
              </span>
            </Link>

            <nav className="hidden lg:flex items-center gap-6 text-sm text-[#57534E] dark:text-[#D4D4D8]">
              <a href="#catalogo" className="hover:text-[#141413] dark:hover:text-white transition-colors">
                {t("navCatalog")}
              </a>
              <a href="#proceso" className="hover:text-[#141413] dark:hover:text-white transition-colors">
                {t("navHowItWorks")}
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <ThemeLangToggle compact />

            <button
              type="button"
              onClick={() => {
                setLoginError(null);
                setLoginOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-full border border-[#D6CFC5] dark:border-white/20 bg-white/85 dark:bg-white/10 hover:bg-[#141413] hover:text-white dark:hover:bg-[#F59E0B] dark:hover:text-[#090B12] transition-all text-[11px] sm:text-xs font-semibold cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              <span>{t("loginBtn")}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCheckoutStep("cart");
                setCartOpen(true);
              }}
              aria-label={t("bagBtn")}
              className="relative inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-2 rounded-full bg-gradient-to-r from-[#141413] to-[#292524] dark:from-[#0F766E] dark:to-[#0D9488] text-white text-xs font-semibold shadow-md cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">{t("bagBtn")}</span>
              <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-white text-[#141413] text-[10px] font-mono font-bold">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile-First Editorial Hero */}
      <section className="relative overflow-hidden border-b border-[#E8E0D5]/70 dark:border-white/10">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -left-24 w-72 sm:w-96 h-72 sm:h-96 rounded-full bg-gradient-to-br from-amber-300/35 via-rose-300/25 to-transparent dark:from-amber-500/20 dark:via-pink-500/15 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 right-0 w-72 sm:w-[28rem] h-72 sm:h-[28rem] rounded-full bg-gradient-to-tl from-teal-300/30 via-emerald-200/25 to-transparent dark:from-teal-500/20 dark:via-indigo-500/15 blur-3xl"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-4 sm:space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 dark:bg-white/10 backdrop-blur-md border border-[#E5DDD2] dark:border-white/15 text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#57534E] dark:text-[#E4E4E7]">
                <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
                {t("heroBadge")}
              </div>

              <h1 className="font-serif text-[2rem] sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.06]">
                {t("heroTitle")}
              </h1>

              <p className="text-sm sm:text-lg text-[#57534E] dark:text-[#D4D4D8] max-w-xl leading-relaxed">
                {t("heroSubtitle")}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                <a
                  href="#catalogo"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-gradient-to-r from-[#141413] via-[#1C1917] to-[#0F766E] dark:from-[#F59E0B] dark:to-[#EA580C] text-white dark:text-[#090B12] active:scale-[0.98] transition-all text-sm font-semibold shadow-lg"
                >
                  {t("exploreCta")}
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#proceso"
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-3.5 rounded-full border border-[#D6CFC5] dark:border-white/20 bg-white/85 dark:bg-white/10 backdrop-blur-md active:scale-[0.98] transition-all text-sm font-semibold"
                >
                  {t("navHowItWorks")}
                </a>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#E8E0D5] dark:border-white/10 max-w-lg">
                <div>
                  <p className="font-mono text-base sm:text-lg font-bold">100%</p>
                  <p className="text-[11px] text-[#78716C] dark:text-[#A1A1AA]">{t("statOriginal")}</p>
                </div>
                <div>
                  <p className="font-mono text-base sm:text-lg font-bold">24–48h</p>
                  <p className="text-[11px] text-[#78716C] dark:text-[#A1A1AA]">{t("statDelivery")}</p>
                </div>
                <div>
                  <p className="font-mono text-base sm:text-lg font-bold">SKU/QR</p>
                  <p className="text-[11px] text-[#78716C] dark:text-[#A1A1AA]">{t("statQr")}</p>
                </div>
              </div>
            </div>

            {/* Lookbook Grid: swipeable compact row on mobile, asymmetric editorial on desktop */}
            <div className="lg:col-span-6">
              {/* Mobile Horizontal Lookbook Rail */}
              <div className="flex lg:hidden gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1 snap-x">
                {featuredProducts.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDetailProduct(item)}
                    className="snap-start shrink-0 w-[68vw] max-w-[260px] relative aspect-[4/5] rounded-2xl overflow-hidden bg-white/70 dark:bg-white/5 border border-white/80 dark:border-white/15 shadow-lg text-left"
                  >
                    <img
                      src={item.enhancedImageUrl || item.originalImageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-2.5 bottom-2.5 bg-white/92 dark:bg-[#0F172A]/90 backdrop-blur-md rounded-xl p-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-[#78716C] dark:text-[#A1A1AA] truncate">
                          {item.brand} · {item.size}
                        </p>
                        <p className="text-xs font-semibold truncate">{item.title}</p>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF] shrink-0">
                        ${item.salePriceUsd.toFixed(0)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Desktop Asymmetric Grid */}
              <div className="hidden lg:grid grid-cols-12 gap-4 items-end">
                <div className="col-span-7">
                  {featuredProducts[0] && (
                    <button
                      type="button"
                      onClick={() => setDetailProduct(featuredProducts[0])}
                      className="group relative block w-full aspect-[4/5] rounded-3xl overflow-hidden bg-white/70 dark:bg-white/5 border border-white/80 dark:border-white/15 shadow-xl shadow-black/10 text-left cursor-pointer"
                    >
                      <img
                        src={featuredProducts[0].enhancedImageUrl || featuredProducts[0].originalImageUrl}
                        alt={featuredProducts[0].title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                      <div className="absolute inset-x-3 bottom-3 bg-white/92 dark:bg-[#0F172A]/90 backdrop-blur-md rounded-2xl p-3 border border-white/80 dark:border-white/15 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10px] uppercase tracking-[0.14em] text-[#78716C] dark:text-[#A1A1AA]">
                            {featuredProducts[0].brand} · {t("sizeLabel")} {featuredProducts[0].size}
                          </p>
                          <p className="text-sm font-semibold truncate">{featuredProducts[0].title}</p>
                        </div>
                        <span className="font-mono text-sm font-bold shrink-0 text-[#0F766E] dark:text-[#2DD4BF]">
                          ${featuredProducts[0].salePriceUsd.toFixed(0)}
                        </span>
                      </div>
                    </button>
                  )}
                </div>

                <div className="col-span-5 space-y-4">
                  {featuredProducts[1] && (
                    <button
                      type="button"
                      onClick={() => setDetailProduct(featuredProducts[1])}
                      className="group relative block w-full aspect-[4/4] rounded-3xl overflow-hidden bg-white/70 dark:bg-white/5 border border-white/80 dark:border-white/15 shadow-lg shadow-black/10 text-left cursor-pointer"
                    >
                      <img
                        src={featuredProducts[1].enhancedImageUrl || featuredProducts[1].originalImageUrl}
                        alt={featuredProducts[1].title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md rounded-xl px-2.5 py-2 flex items-center justify-between">
                        <span className="text-xs font-semibold truncate">{featuredProducts[1].brand}</span>
                        <span className="font-mono text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                          ${featuredProducts[1].salePriceUsd.toFixed(0)}
                        </span>
                      </div>
                    </button>
                  )}

                  {featuredProducts[2] && (
                    <button
                      type="button"
                      onClick={() => setDetailProduct(featuredProducts[2])}
                      className="group relative block w-full aspect-[4/3] rounded-3xl overflow-hidden bg-white/70 dark:bg-white/5 border border-white/80 dark:border-white/15 shadow-lg shadow-black/10 text-left cursor-pointer"
                    >
                      <img
                        src={featuredProducts[2].enhancedImageUrl || featuredProducts[2].originalImageUrl}
                        alt={featuredProducts[2].title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md rounded-xl px-2.5 py-2 flex items-center justify-between">
                        <span className="text-xs font-semibold truncate">{featuredProducts[2].brand}</span>
                        <span className="font-mono text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                          ${featuredProducts[2].salePriceUsd.toFixed(0)}
                        </span>
                      </div>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Section */}
      <main id="catalogo" className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5 sm:mb-8">
          <div>
            <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-[#0F766E] dark:text-[#2DD4BF] font-semibold mb-1">
              {t("availableNow")}
            </p>
            <h2 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight">
              {t("activeCollection")}
            </h2>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-[#78716C] dark:text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white/85 dark:bg-white/10 backdrop-blur-md border border-[#E2DBD1] dark:border-white/15 text-sm focus:outline-none focus:border-[#141413] dark:focus:border-[#F59E0B]"
            />
          </div>
        </div>

        {/* Swipeable Mobile Filters */}
        <div className="space-y-3 pb-5 mb-6 border-b border-[#E8E0D5]/80 dark:border-white/10">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-3 px-3 sm:mx-0 sm:px-0 sm:flex-wrap">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] shadow-sm"
                    : "bg-white/85 dark:bg-white/10 border border-[#E2DBD1] dark:border-white/15 text-[#57534E] dark:text-[#D4D4D8]"
                }`}
              >
                {cat === "ALL" ? t("allLabel") : cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-3 px-3 sm:mx-0 sm:px-0">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#78716C] dark:text-[#A1A1AA] shrink-0" />
            <span className="text-xs text-[#78716C] dark:text-[#A1A1AA] shrink-0">{t("sizeLabel")}:</span>
            {sizes.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSelectedSize(sz)}
                className={`shrink-0 px-3 py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                  selectedSize === sz
                    ? "bg-[#141413] dark:bg-[#0D9488] text-white"
                    : "bg-white/85 dark:bg-white/10 border border-[#E2DBD1] dark:border-white/15 text-[#57534E] dark:text-[#D4D4D8]"
                }`}
              >
                {sz === "ALL" ? t("allLabel") : sz}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid: 2 columns on mobile (Instagram/Zara style), 3 on desktop */}
        {filteredProducts.length === 0 ? (
          <div className="text-center py-16 bg-white/80 dark:bg-white/5 backdrop-blur-md rounded-3xl border border-[#E8E0D5] dark:border-white/10 px-4">
            <PackageCheck className="w-10 h-10 text-[#A8A29E] mx-auto mb-3" />
            <p className="font-serif text-2xl">{t("noResultsTitle")}</p>
            <p className="text-sm text-[#78716C] dark:text-[#A1A1AA] mt-1">{t("noResultsDesc")}</p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSelectedCategory("ALL");
                setSelectedSize("ALL");
              }}
              className="mt-5 px-5 py-2.5 rounded-full bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] text-xs font-semibold cursor-pointer"
            >
              {t("viewAllBtn")}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-7">
            {filteredProducts.map((product) => {
              const displayImg = product.enhancedImageUrl || product.originalImageUrl;
              return (
                <article
                  key={product.id}
                  className="group bg-white/88 dark:bg-[#111625]/88 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-white/90 dark:border-white/10 overflow-hidden flex flex-col shadow-md shadow-black/5 transition-all"
                >
                  <div
                    onClick={() => setDetailProduct(product)}
                    className="relative aspect-[3/4] sm:aspect-[4/5] bg-[#F4F1EC] dark:bg-[#181E30] overflow-hidden cursor-pointer"
                  >
                    <img
                      src={displayImg}
                      alt={product.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />

                    <div className="absolute top-2 left-2 flex flex-col gap-1">
                      {product.aiEnhanced && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/92 dark:bg-[#090B12]/85 text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#2DD4BF]">
                          <Sparkles className="w-2.5 h-2.5" />
                          <span className="hidden sm:inline">{t("aiStudioBadge")}</span>
                          <span className="sm:hidden">IA</span>
                        </span>
                      )}
                      {product.stock === 1 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7]/95 text-[#92400E] text-[9px] sm:text-[10px] font-semibold uppercase">
                          {t("lastPieceBadge")}
                        </span>
                      )}
                    </div>

                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#141413]/85 text-white font-mono text-[10px] sm:text-[11px]">
                      {product.size}
                    </div>
                  </div>

                  <div className="p-3 sm:p-5 flex-1 flex flex-col justify-between gap-2.5 sm:gap-4">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.12em] text-[#78716C] dark:text-[#A1A1AA] truncate">
                        {product.brand}
                      </p>
                      <h3
                        onClick={() => setDetailProduct(product)}
                        className="font-serif text-base sm:text-xl font-semibold mt-0.5 line-clamp-2 leading-tight cursor-pointer"
                      >
                        {product.title}
                      </h3>
                      <p className="text-[11px] text-[#78716C] dark:text-[#A1A1AA] mt-1 truncate">
                        {product.color} · {t("stockLabel")}: {product.stock}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t border-[#F0ECE6] dark:border-white/10">
                      <span className="font-mono text-base sm:text-xl font-bold">
                        ${product.salePriceUsd.toFixed(2)}
                      </span>

                      <button
                        type="button"
                        onClick={() => addToCart(product)}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-2 rounded-full bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] active:scale-[0.97] transition-all text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {t("addBtn")}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Value Props */}
        <section id="proceso" className="mt-14 sm:mt-20 pt-10 border-t border-[#E8E0D5]/80 dark:border-white/10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            <div className="bg-white/80 dark:bg-[#111625]/80 backdrop-blur-md rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-white/90 dark:border-white/10 shadow-sm">
              <ShieldCheck className="w-6 h-6 text-[#0F766E] dark:text-[#2DD4BF] mb-2.5" />
              <h3 className="font-serif text-xl font-semibold">{t("authenticityTitle")}</h3>
              <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] mt-1 leading-relaxed">
                {t("authenticityDesc")}
              </p>
            </div>
            <div className="bg-white/80 dark:bg-[#111625]/80 backdrop-blur-md rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-white/90 dark:border-white/10 shadow-sm">
              <Truck className="w-6 h-6 text-[#141413] dark:text-[#F59E0B] mb-2.5" />
              <h3 className="font-serif text-xl font-semibold">{t("shippingTitle")}</h3>
              <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] mt-1 leading-relaxed">
                {t("shippingDesc")}
              </p>
            </div>
            <div className="bg-white/80 dark:bg-[#111625]/80 backdrop-blur-md rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-white/90 dark:border-white/10 shadow-sm">
              <CreditCard className="w-6 h-6 text-[#D97706] dark:text-[#FBBF24] mb-2.5" />
              <h3 className="font-serif text-xl font-semibold">{t("paymentsTitle")}</h3>
              <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] mt-1 leading-relaxed">
                {t("paymentsDesc")}
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#141413] dark:bg-[#05070D] text-[#D6D3D1] py-8 mt-10 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div>
            <p className="font-serif text-2xl text-white tracking-[0.12em]">{settings.storeName}</p>
            <p className="text-xs text-[#A8A29E] mt-1">
              WhatsApp Ecuador: {settings.whatsappNumber} · Beta MVP
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoginError(null);
              setLoginOpen(true);
            }}
            className="text-xs px-4 py-2.5 rounded-full border border-white/20 hover:bg-white hover:text-[#141413] transition-colors font-medium cursor-pointer"
          >
            {t("footerAdminLink")}
          </button>
        </div>
      </footer>

      {/* Mobile Floating Cart Bar when items are in cart */}
      {cartCount > 0 && !cartOpen && (
        <div className="fixed bottom-3 inset-x-3 z-40 sm:hidden pb-safe">
          <button
            type="button"
            onClick={() => {
              setCheckoutStep("cart");
              setCartOpen(true);
            }}
            className="w-full py-3.5 px-5 rounded-full bg-gradient-to-r from-[#141413] to-[#0F766E] dark:from-[#F59E0B] dark:to-[#EA580C] text-white dark:text-[#090B12] shadow-2xl flex items-center justify-between font-semibold text-sm active:scale-[0.98]"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              {t("yourBag")} ({cartCount})
            </span>
            <span className="font-mono font-bold inline-flex items-center gap-1.5">
              ${cartSubtotal.toFixed(2)}
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        </div>
      )}

      {/* Product Detail Bottom Sheet (mobile) / Modal (desktop) */}
      {detailProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setDetailProduct(null)}
        >
          <div
            className="bg-white dark:bg-[#111625] rounded-t-3xl sm:rounded-3xl max-w-3xl w-full max-h-[92dvh] overflow-y-auto grid grid-cols-1 md:grid-cols-2 shadow-2xl border border-white/20"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[4/4] sm:aspect-[4/5] md:aspect-auto bg-[#F4F1EC] dark:bg-[#181E30]">
              <img
                src={detailProduct.enhancedImageUrl || detailProduct.originalImageUrl}
                alt={detailProduct.title}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                className="md:hidden absolute top-3 right-3 p-2 rounded-full bg-white/90 text-[#141413] shadow-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sm:p-8 flex flex-col justify-between pb-safe">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.16em] text-[#78716C] dark:text-[#A1A1AA]">
                      {detailProduct.brand} · {detailProduct.category}
                    </p>
                    <h3 className="font-serif text-2xl sm:text-3xl font-semibold mt-1">
                      {detailProduct.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailProduct(null)}
                    className="hidden md:block p-1.5 rounded-full hover:bg-[#F5F2EC] dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <p className="font-mono text-2xl font-bold mt-3 text-[#0F766E] dark:text-[#2DD4BF]">
                  ${detailProduct.salePriceUsd.toFixed(2)}{" "}
                  <span className="text-xs font-normal text-[#78716C] dark:text-[#A1A1AA]">USD</span>
                </p>

                <p className="text-sm text-[#57534E] dark:text-[#D4D4D8] mt-3 leading-relaxed">
                  {detailProduct.description ||
                    `${detailProduct.material}, ${detailProduct.color}, ${detailProduct.size}.`}
                </p>

                <div className="grid grid-cols-2 gap-3 mt-4 p-3.5 rounded-2xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E8E3DC] dark:border-white/10 text-xs">
                  <div>
                    <span className="text-[#78716C] dark:text-[#A1A1AA] block">{t("sizeLabel")}</span>
                    <span className="font-semibold">{detailProduct.size}</span>
                  </div>
                  <div>
                    <span className="text-[#78716C] dark:text-[#A1A1AA] block">Color</span>
                    <span className="font-semibold">{detailProduct.color}</span>
                  </div>
                  <div>
                    <span className="text-[#78716C] dark:text-[#A1A1AA] block">Material</span>
                    <span className="font-semibold">{detailProduct.material}</span>
                  </div>
                  <div>
                    <span className="text-[#78716C] dark:text-[#A1A1AA] block">SKU / {t("stockLabel")}</span>
                    <span className="font-mono font-semibold">
                      {detailProduct.sku} ({detailProduct.stock})
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  addToCart(detailProduct);
                  setDetailProduct(null);
                  setCartOpen(true);
                }}
                className="w-full mt-5 py-3.5 rounded-full bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] active:scale-[0.98] transition-all text-sm font-semibold cursor-pointer"
              >
                {t("addToBagBtn")} · ${detailProduct.salePriceUsd.toFixed(2)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Height Mobile-Friendly Cart & Checkout Drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex justify-end"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-[#FFFBF5] dark:bg-[#0F1422] h-dvh flex flex-col shadow-2xl border-l border-[#E8E0D5] dark:border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-white/95 dark:bg-[#111625] border-b border-[#E8E3DC] dark:border-white/10 flex items-center justify-between">
              <div>
                <h3 className="font-serif text-2xl font-semibold">
                  {checkoutStep === "cart"
                    ? t("yourBag")
                    : checkoutStep === "checkout"
                      ? t("checkoutTitle")
                      : t("orderConfirmed")}
                </h3>
                <p className="text-xs text-[#78716C] dark:text-[#A1A1AA]">
                  {checkoutStep === "cart"
                    ? `${cartCount} ${t("itemsInBag")}`
                    : checkoutStep === "checkout"
                      ? t("secureShippingEc")
                      : t("stockUpdatedAuto")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="p-2 rounded-full hover:bg-[#F2EDE6] dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {checkoutStep === "success" && orderSuccess ? (
                <div className="text-center py-8 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-[#CCFBF1] dark:bg-[#0F766E]/30 text-[#0F766E] dark:text-[#2DD4BF] flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <h4 className="font-serif text-3xl font-semibold">{t("thanksOrder")}</h4>
                  <p className="text-sm text-[#57534E] dark:text-[#A1A1AA]">{t("orderRegisteredDesc")}</p>
                  <div className="bg-white dark:bg-white/5 rounded-2xl p-4 border border-[#E8E3DC] dark:border-white/10 text-left space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#78716C] dark:text-[#A1A1AA]">{t("orderNumberLabel")}</span>
                      <span className="font-mono font-bold">{orderSuccess.orderNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#78716C] dark:text-[#A1A1AA]">{t("totalPaidLabel")}</span>
                      <span className="font-mono font-bold">
                        ${orderSuccess.totalUsd.toFixed(2)} USD
                      </span>
                    </div>
                    {orderSuccess.archivedCount > 0 && (
                      <p className="text-xs text-[#0F766E] dark:text-[#2DD4BF] pt-2 border-t border-[#F0ECE6] dark:border-white/10">
                        {orderSuccess.archivedCount} {t("autoArchivedNotice")}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      setCheckoutStep("cart");
                    }}
                    className="w-full py-3.5 rounded-full bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] text-sm font-semibold cursor-pointer"
                  >
                    {t("continueShopping")}
                  </button>
                </div>
              ) : checkoutStep === "cart" ? (
                cart.length === 0 ? (
                  <div className="text-center py-16">
                    <ShoppingBag className="w-10 h-10 text-[#A8A29E] mx-auto mb-3" />
                    <p className="font-serif text-xl">{t("emptyBag")}</p>
                    <p className="text-xs text-[#78716C] dark:text-[#A1A1AA] mt-1">{t("emptyBagDesc")}</p>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {cart.map((item) => (
                      <div
                        key={item.productId}
                        className="flex gap-3 bg-white dark:bg-white/5 p-3 rounded-2xl border border-[#E8E3DC] dark:border-white/10"
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-20 h-24 object-cover rounded-xl bg-[#F4F1EC] shrink-0"
                        />
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between gap-2">
                              <p className="text-sm font-semibold truncate">{item.title}</p>
                              <button
                                type="button"
                                onClick={() => removeFromCart(item.productId)}
                                className="p-1 text-[#A8A29E] hover:text-red-500 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            <p className="text-xs text-[#78716C] dark:text-[#A1A1AA]">
                              {t("sizeLabel")} {item.size} · {item.color}
                            </p>
                          </div>

                          <div className="flex items-center justify-between mt-2">
                            <div className="inline-flex items-center border border-[#E2DBD1] dark:border-white/15 rounded-full bg-[#FBF9F6] dark:bg-white/5">
                              <button
                                type="button"
                                onClick={() => updateQty(item.productId, -1)}
                                className="p-2 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2.5 text-xs font-mono font-bold">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(item.productId, 1)}
                                disabled={item.quantity >= item.maxStock}
                                className="p-2 disabled:opacity-30 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <span className="font-mono text-sm font-bold">
                              ${(item.priceUsd * item.quantity).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <form id="checkout-form" onSubmit={handleCompleteCheckout} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                      {t("fullNameLabel")}
                    </label>
                    <input
                      required
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ej. María José Velasco"
                      className="w-full px-3.5 py-3 rounded-xl bg-white dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-base sm:text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                        {t("whatsappLabel")}
                      </label>
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="+593 99 ..."
                        className="w-full px-3.5 py-3 rounded-xl bg-white dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-base sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                        {t("cityLabel")}
                      </label>
                      <select
                        value={shippingCity}
                        onChange={(e) => setShippingCity(e.target.value)}
                        className="w-full px-3.5 py-3 rounded-xl bg-white dark:bg-[#111625] border border-[#E2DBD1] dark:border-white/15 text-base sm:text-sm"
                      >
                        {ECUADOR_CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                      {t("emailLabel")}
                    </label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="w-full px-3.5 py-3 rounded-xl bg-white dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                      {t("addressLabel")}
                    </label>
                    <input
                      type="text"
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      className="w-full px-3.5 py-3 rounded-xl bg-white dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-base sm:text-sm"
                    />
                  </div>

                  <div className="pt-1">
                    <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-2">
                      {t("paymentMethodLabel")}
                    </label>
                    <div className="grid grid-cols-1 gap-2">
                      {[
                        { id: "PAYPHONE" as const, label: "PayPhone (Ecuador)", icon: Smartphone },
                        { id: "TARJETA_ONLINE" as const, label: "Tarjeta Crédito / Débito", icon: CreditCard },
                        { id: "TRANSFERENCIA" as const, label: "Transferencia Bancaria EC", icon: Building2 },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPaymentMethod(m.id)}
                          className={`flex items-center gap-3 p-3.5 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                            paymentMethod === m.id
                              ? "border-[#141413] dark:border-[#F59E0B] bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12]"
                              : "border-[#E2DBD1] dark:border-white/15 bg-white dark:bg-white/5"
                          }`}
                        >
                          <m.icon className="w-4 h-4 shrink-0" />
                          <span>{m.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {checkoutError && (
                    <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
                      {checkoutError}
                    </div>
                  )}
                </form>
              )}
            </div>

            {checkoutStep !== "success" && cart.length > 0 && (
              <div className="p-5 bg-white/95 dark:bg-[#111625] border-t border-[#E8E3DC] dark:border-white/10 space-y-3 pb-safe">
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between text-[#57534E] dark:text-[#A1A1AA]">
                    <span>{t("subtotalLabel")}</span>
                    <span className="font-mono">${cartSubtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#57534E] dark:text-[#A1A1AA]">
                    <span>
                      {t("shippingLabel")} ({shippingCity})
                    </span>
                    <span className="font-mono">
                      {shippingUsd === 0 ? t("freeLabel") : `$${shippingUsd.toFixed(2)}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-bold pt-2 border-t border-[#F0ECE6] dark:border-white/10">
                    <span>{t("totalLabel")}</span>
                    <span className="font-mono">${cartTotal.toFixed(2)} USD</span>
                  </div>
                </div>

                {checkoutStep === "cart" ? (
                  <button
                    type="button"
                    onClick={() => setCheckoutStep("checkout")}
                    className="w-full py-3.5 rounded-full bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] active:scale-[0.98] transition-all text-sm font-semibold cursor-pointer"
                  >
                    {t("proceedCheckout")}
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCheckoutStep("cart")}
                      className="px-4 py-3.5 rounded-full border border-[#D6CFC5] dark:border-white/20 text-xs font-semibold cursor-pointer"
                    >
                      {t("backBtn")}
                    </button>
                    <button
                      type="submit"
                      form="checkout-form"
                      disabled={submitting}
                      className="flex-1 py-3.5 rounded-full bg-[#0F766E] text-white hover:bg-[#0D625B] transition-colors text-sm font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? t("processingBtn") : `${t("payBtn")} $${cartTotal.toFixed(2)}`}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal de Login Integrado (un solo link para Tienda + Admin/Almacén) */}
      {loginOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setLoginOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#111625] text-[#141413] dark:text-[#F5F5F4] rounded-t-3xl sm:rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-white/20 space-y-5 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#0F766E] dark:text-[#2DD4BF] font-bold">
                  <Sparkles className="w-3 h-3" />
                  {settings.storeName}
                </span>
                <h3 className="font-serif text-2xl font-semibold mt-0.5">{t("loginTitle")}</h3>
                <p className="text-xs text-[#78716C] dark:text-[#A1A1AA] mt-0.5">
                  {t("loginSubtitle")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLoginOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#F5F2EC] dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleStoreLogin(loginEmail, loginPassword);
              }}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-xs font-medium text-[#57534E] dark:text-[#D4D4D8] mb-1">
                  {t("emailField")}
                </label>
                <input
                  required
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-base sm:text-sm focus:outline-none focus:border-[#141413] dark:focus:border-[#F59E0B]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#57534E] dark:text-[#D4D4D8] mb-1">
                  {t("passwordField")}
                </label>
                <input
                  required
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-base sm:text-sm focus:outline-none focus:border-[#141413] dark:focus:border-[#F59E0B]"
                />
              </div>

              {loginError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#141413] to-[#0F766E] dark:from-[#F59E0B] dark:to-[#EA580C] text-white dark:text-[#090B12] text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                {loginLoading ? t("processingBtn") : t("signInBtn")}
              </button>
            </form>

            {/* Accesos rápidos Beta */}
            <div className="pt-3 border-t border-[#F0ECE6] dark:border-white/10 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#A1A1AA]">
                {t("quickDemoAccess")}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={loginLoading}
                  onClick={() => handleStoreLogin("admin@usavibes.com", "admin123")}
                  className="py-2.5 px-3 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 hover:border-[#141413] dark:hover:border-[#F59E0B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5 text-[#D97706]" />
                  Admin
                </button>
                <button
                  type="button"
                  disabled={loginLoading}
                  onClick={() => handleStoreLogin("almacen@usavibes.com", "almacen123")}
                  className="py-2.5 px-3 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 hover:border-[#0F766E] dark:hover:border-[#2DD4BF] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Package className="w-3.5 h-3.5 text-[#0F766E]" />
                  Almacén
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
