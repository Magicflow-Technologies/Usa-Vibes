"use client";

import React, { useEffect, useState } from "react";
import {
  TrendingUp,
  DollarSign,
  AlertTriangle,
  Archive,
  RefreshCw,
  Tag,
  Settings,
  CheckCircle2,
  BarChart3,
} from "lucide-react";
import { useAppPreferences } from "../AppPreferencesProvider";

interface MetricsPayload {
  settings: {
    storeName: string;
    tagline: string;
    stagnantDaysThreshold: number;
    salesTaxRate: number;
    shippingFlatRate: number;
    whatsappNumber: string;
  };
  kpis: {
    totalRevenueUsd: number;
    totalCostOfGoodsUsd: number;
    totalProfitUsd: number;
    avgMarginPct: number;
    totalOrders: number;
    totalSoldUnits: number;
    activeSkus: number;
    activeUnits: number;
    inTransitSkus: number;
    archivedSkus: number;
    inventoryCostValueUsd: number;
    inventoryRetailValueUsd: number;
    sellThroughRatePct: number;
    avgDaysToSell: number;
    stagnantCount: number;
  };
  stagnantProducts: Array<{
    id: string;
    sku: string;
    title: string;
    brand: string;
    size: string;
    color: string;
    stock: number;
    salePriceUsd: number;
    costUsd: number;
    imageUrl: string;
    daysSinceActivity: number;
    suggestedDiscountPrice: number;
  }>;
  byChannel: Record<string, { orders: number; revenueUsd: number; profitUsd: number }>;
  byCategory: Array<{
    category: string;
    revenueUsd: number;
    profitUsd: number;
    unitsSold: number;
    marginPct: number;
  }>;
  archivedHistory: Array<{
    id: string;
    sku: string;
    title: string;
    brand: string;
    size: string;
    color: string;
    initialStock: number;
    costUsd: number;
    salePriceUsd: number;
    archivedAt: string | null;
    imageUrl: string;
  }>;
}

interface MetricsTabProps {
  refreshTrigger: number;
  onSettingsUpdated: () => Promise<void>;
  onInventoryUpdated: () => Promise<void>;
}

export default function MetricsTab({
  refreshTrigger,
  onSettingsUpdated,
  onInventoryUpdated,
}: MetricsTabProps) {
  const { t } = useAppPreferences();
  const [data, setData] = useState<MetricsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [discountingId, setDiscountingId] = useState<string | null>(null);

  const [storeName, setStoreName] = useState("");
  const [tagline, setTagline] = useState("");
  const [stagnantDays, setStagnantDays] = useState(30);
  const [shippingFlat, setShippingFlat] = useState(5);
  const [whatsapp, setWhatsapp] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  async function loadMetrics() {
    setLoading(true);
    try {
      const res = await fetch("/api/metrics", { cache: "no-store" });
      if (res.ok) {
        const json: MetricsPayload = await res.json();
        setData(json);
        setStoreName(json.settings.storeName);
        setTagline(json.settings.tagline);
        setStagnantDays(json.settings.stagnantDaysThreshold);
        setShippingFlat(json.settings.shippingFlatRate);
        setWhatsapp(json.settings.whatsappNumber);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMetrics();
  }, [refreshTrigger]);

  async function applyClearanceDiscount(productId: string, newPrice: number) {
    setDiscountingId(productId);
    try {
      await fetch(`/api/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ salePriceUsd: newPrice }),
      });
      await onInventoryUpdated();
      await loadMetrics();
    } finally {
      setDiscountingId(null);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSaved(false);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName,
          tagline,
          stagnantDaysThreshold: Number(stagnantDays) || 30,
          shippingFlatRate: Number(shippingFlat) || 0,
          whatsappNumber: whatsapp,
        }),
      });
      if (res.ok) {
        setSettingsSaved(true);
        await onSettingsUpdated();
        await loadMetrics();
      }
    } finally {
      setSavingSettings(false);
    }
  }

  const cardClass =
    "bg-white/88 dark:bg-[#111625]/88 backdrop-blur-md rounded-3xl border border-white/90 dark:border-white/10 shadow-md shadow-black/5";

  if (loading || !data) {
    return (
      <div className={`${cardClass} p-12 text-center text-sm text-[#78716C] dark:text-[#A1A1AA]`}>
        Calculando márgenes, rotación y alertas de stock estancado...
      </div>
    );
  }

  const { kpis } = data;

  return (
    <div className="space-y-6">
      {/* KPI Cards: 2x2 en celular, 4 en escritorio */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className={`${cardClass} p-4 sm:p-5`}>
          <div className="flex items-center justify-between text-[11px] sm:text-xs text-[#78716C] dark:text-[#A1A1AA]">
            <span className="truncate">{t("grossSales")}</span>
            <DollarSign className="w-4 h-4 shrink-0" />
          </div>
          <p className="font-mono text-xl sm:text-2xl font-bold mt-1.5 sm:mt-2">
            ${kpis.totalRevenueUsd.toFixed(2)}
          </p>
          <p className="text-[11px] sm:text-xs text-[#78716C] dark:text-[#A1A1AA] mt-1">
            {kpis.totalOrders} ped. · {kpis.totalSoldUnits} u.
          </p>
        </div>

        <div className={`${cardClass} p-4 sm:p-5`}>
          <div className="flex items-center justify-between text-[11px] sm:text-xs text-[#78716C] dark:text-[#A1A1AA]">
            <span className="truncate">{t("netProfitMargin")}</span>
            <TrendingUp className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF] shrink-0" />
          </div>
          <p className="font-mono text-xl sm:text-2xl font-bold text-[#0F766E] dark:text-[#2DD4BF] mt-1.5 sm:mt-2">
            ${kpis.totalProfitUsd.toFixed(2)}
          </p>
          <p className="text-[11px] sm:text-xs text-[#0F766E] dark:text-[#2DD4BF] font-semibold mt-1">
            Margen: {kpis.avgMarginPct}%
          </p>
        </div>

        <div className={`${cardClass} p-4 sm:p-5`}>
          <div className="flex items-center justify-between text-[11px] sm:text-xs text-[#78716C] dark:text-[#A1A1AA]">
            <span className="truncate">{t("inventoryRotation")}</span>
            <RefreshCw className="w-4 h-4 shrink-0" />
          </div>
          <p className="font-mono text-xl sm:text-2xl font-bold mt-1.5 sm:mt-2">
            {kpis.sellThroughRatePct}%
          </p>
          <p className="text-[11px] sm:text-xs text-[#78716C] dark:text-[#A1A1AA] mt-1">
            {kpis.avgDaysToSell}d prom. · {kpis.activeUnits} act.
          </p>
        </div>

        <div className={`${cardClass} p-4 sm:p-5`}>
          <div className="flex items-center justify-between text-[11px] sm:text-xs text-[#78716C] dark:text-[#A1A1AA]">
            <span className="truncate">{t("stagnantAlerts")}</span>
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
          </div>
          <p className="font-mono text-xl sm:text-2xl font-bold text-[#D97706] dark:text-[#FBBF24] mt-1.5 sm:mt-2">
            {kpis.stagnantCount}
          </p>
          <p className="text-[11px] sm:text-xs text-[#78716C] dark:text-[#A1A1AA] mt-1">
            &gt; {data.settings.stagnantDaysThreshold}d · ${kpis.inventoryCostValueUsd.toFixed(0)}
          </p>
        </div>
      </div>

      {/* Stagnant Stock + Category Margins */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#FFFBEB]/95 dark:bg-amber-950/45 backdrop-blur-md rounded-3xl border border-[#FCD34D] dark:border-amber-500/35 p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#B45309] dark:text-amber-300" />
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#92400E] dark:text-amber-200">
                {t("stagnantAlerts")} (&gt; {data.settings.stagnantDaysThreshold} días)
              </h3>
              <p className="text-xs text-[#78350F] dark:text-amber-200/80">
                Prendas activas sin rotación reciente. Aplica descuento del 15% en 1 clic.
              </p>
            </div>
          </div>

          {data.stagnantProducts.length === 0 ? (
            <div className="p-5 bg-white dark:bg-[#111625] rounded-2xl text-xs text-[#0F766E] dark:text-[#2DD4BF]">
              ¡Sin stock estancado por encima de {data.settings.stagnantDaysThreshold} días!
            </div>
          ) : (
            <div className="space-y-3">
              {data.stagnantProducts.map((item) => (
                <div
                  key={item.id}
                  className="bg-white dark:bg-[#111625] rounded-2xl p-3.5 border border-[#FDE68A] dark:border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-12 h-14 rounded-xl object-cover shrink-0"
                    />
                    <div>
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="text-xs text-[#78716C] dark:text-[#A1A1AA] font-mono">
                        {item.sku} · {t("sizeLabel")} {item.size} · Stock: {item.stock}
                      </p>
                      <span className="inline-block mt-1 text-[11px] font-semibold text-[#B45309] dark:text-amber-200 bg-[#FEF3C7] dark:bg-amber-500/20 px-2 py-0.5 rounded-full">
                        {item.daysSinceActivity} días sin rotar
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right font-mono text-xs">
                      <span className="text-[#78716C] line-through block">
                        ${item.salePriceUsd.toFixed(2)}
                      </span>
                      <span className="font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                        ${item.suggestedDiscountPrice.toFixed(2)}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={discountingId === item.id}
                      onClick={() => applyClearanceDiscount(item.id, item.suggestedDiscountPrice)}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#B45309] dark:bg-[#F59E0B] text-white dark:text-[#090B12] text-xs font-semibold cursor-pointer"
                    >
                      <Tag className="w-3.5 h-3.5" />
                      -15%
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={`lg:col-span-5 p-5 space-y-5 ${cardClass}`}>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            <h3 className="font-serif text-xl font-semibold">Rentabilidad por Categoría</h3>
          </div>

          <div className="space-y-3">
            {data.byCategory.map((cat) => (
              <div key={cat.category} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold">
                    {cat.category} ({cat.unitsSold} u.)
                  </span>
                  <span className="font-mono text-[#0F766E] dark:text-[#2DD4BF] font-bold">
                    +${cat.profitUsd.toFixed(2)} ({cat.marginPct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#F2EDE6] dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0F766E] to-[#14B8A6]"
                    style={{ width: `${Math.min(100, Math.max(8, cat.marginPct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#F0ECE6] dark:border-white/10 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#A1A1AA]">
              Ventas por Canal
            </p>
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(data.byChannel).map(([channel, stats]) => (
                <div
                  key={channel}
                  className="p-3 rounded-2xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E8E3DC] dark:border-white/10"
                >
                  <p className="text-[11px] font-mono font-bold text-[#57534E] dark:text-[#A1A1AA]">
                    {channel}
                  </p>
                  <p className="font-mono text-base font-bold mt-1">
                    ${stats.revenueUsd.toFixed(2)}
                  </p>
                  <p className="text-[11px] text-[#0F766E] dark:text-[#2DD4BF]">
                    +${stats.profitUsd.toFixed(2)} ({stats.orders})
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Archived History + Store Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`lg:col-span-7 p-5 space-y-4 ${cardClass}`}>
          <div className="flex items-center gap-2">
            <Archive className="w-5 h-5 text-[#78716C]" />
            <div>
              <h3 className="font-serif text-xl font-semibold">{t("archivedHistory")}</h3>
              <p className="text-xs text-[#78716C] dark:text-[#A1A1AA]">
                Archivado automático al llegar a 0: conserva historial sin falsos duplicados.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {data.archivedHistory.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E8E3DC] dark:border-white/10"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={p.imageUrl}
                    alt={p.title}
                    className="w-10 h-12 rounded-lg object-cover grayscale opacity-80 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{p.title}</p>
                    <p className="text-[11px] font-mono text-[#78716C] dark:text-[#A1A1AA]">
                      {p.sku} · {t("sizeLabel")} {p.size} · Vendidas: {p.initialStock}
                    </p>
                  </div>
                </div>
                <div className="text-right font-mono text-xs shrink-0">
                  <span className="block font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                    +${((p.salePriceUsd - p.costUsd) * p.initialStock).toFixed(2)}
                  </span>
                  <span className="text-[10px] text-[#78716C]">Stock = 0</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleSaveSettings} className={`lg:col-span-5 p-5 space-y-4 ${cardClass}`}>
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            <div>
              <h3 className="font-serif text-xl font-semibold">{t("storeIdentityTitle")}</h3>
              <p className="text-xs text-[#78716C] dark:text-[#A1A1AA]">
                Cuando Maicol pase el nombre oficial, cámbialo aquí al instante.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                Nombre de la Tienda
              </label>
              <input
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                Eslogan
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                  Días Estancado
                </label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={stagnantDays}
                  onChange={(e) => setStagnantDays(Number(e.target.value) || 30)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                  Envío Fijo ($)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  value={shippingFlat}
                  onChange={(e) => setShippingFlat(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                WhatsApp Ecuador
              </label>
              <input
                type="text"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            {settingsSaved ? (
              <span className="inline-flex items-center gap-1 text-xs text-[#0F766E] dark:text-[#2DD4BF] font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                Guardado
              </span>
            ) : (
              <span className="text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                Aplica a tienda, redes y QR
              </span>
            )}
            <button
              type="submit"
              disabled={savingSettings}
              className="px-5 py-2.5 rounded-full bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] text-xs font-semibold cursor-pointer"
            >
              {savingSettings ? t("processingBtn") : t("saveChangesBtn")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
