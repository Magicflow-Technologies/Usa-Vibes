"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  QrCode,
  Wand2,
  Search,
  Archive,
  Plane,
  CheckCircle2,
  Plus,
  Minus,
  AlertTriangle,
} from "lucide-react";
import type { ProductDTO } from "@/lib/types";
import type { UserRole } from "@/lib/auth";
import { useAppPreferences } from "../AppPreferencesProvider";
import LabelPrintModal from "./LabelPrintModal";

export type InventoryFilterType = "ALL" | "ACTIVO" | "LOW_STOCK" | "EN_TRANSITO" | "ARCHIVADO";

interface InventoryTabProps {
  products: ProductDTO[];
  storeName: string;
  userRole: UserRole;
  requestedFilter?: InventoryFilterType | null;
  onConsumeRequestedFilter?: () => void;
  onInventoryUpdated: () => Promise<void>;
  onOpenInStudio: (productId: string) => void;
}

export default function InventoryTab({
  products,
  storeName,
  userRole,
  requestedFilter,
  onConsumeRequestedFilter,
  onInventoryUpdated,
  onOpenInStudio,
}: InventoryTabProps) {
  const { t, lang } = useAppPreferences();
  const isAdmin = userRole === "ADMIN";

  const [statusFilter, setStatusFilter] = useState<InventoryFilterType>("ALL");
  const [search, setSearch] = useState("");
  const [labelProduct, setLabelProduct] = useState<ProductDTO | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    if (requestedFilter) {
      setStatusFilter(requestedFilter);
      onConsumeRequestedFilter?.();
    }
  }, [requestedFilter, onConsumeRequestedFilter]);

  const counts = useMemo(
    () => ({
      ALL: products.length,
      ACTIVO: products.filter((p) => p.status === "ACTIVO").length,
      LOW_STOCK: products.filter((p) => p.status === "ACTIVO" && p.stock === 1).length,
      EN_TRANSITO: products.filter((p) => p.status === "EN_TRANSITO").length,
      ARCHIVADO: products.filter((p) => p.status === "ARCHIVADO").length,
    }),
    [products]
  );

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (statusFilter === "LOW_STOCK") {
        if (!(p.status === "ACTIVO" && p.stock === 1)) return false;
      } else if (statusFilter !== "ALL" && p.status !== statusFilter) {
        return false;
      }
      if (search.trim()) {
        const hay = `${p.sku} ${p.title} ${p.brand} ${p.color} ${p.size} ${p.material}`.toLowerCase();
        if (!hay.includes(search.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [products, statusFilter, search]);

  async function updateProduct(id: string, payload: Record<string, unknown>) {
    setUpdatingId(id);
    try {
      await fetch(`/api/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await onInventoryUpdated();
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Banner rápido si hay prendas activas con stock = 1 */}
      {counts.LOW_STOCK > 0 && statusFilter !== "LOW_STOCK" && (
        <button
          type="button"
          onClick={() => setStatusFilter("LOW_STOCK")}
          className="w-full p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-500/40 flex items-center justify-between gap-3 text-left hover:opacity-95 transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-300 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 animate-pulse" />
            </span>
            <div>
              <p className="text-xs font-bold text-red-700 dark:text-red-200">
                {lang === "en"
                  ? `${counts.LOW_STOCK} active item(s) running out of stock (1 unit left)`
                  : `${counts.LOW_STOCK} prenda(s) activa(s) con stock acabándose (solo queda 1 unidad)`}
              </p>
              <p className="text-[11px] text-red-600/80 dark:text-red-300/80">
                {lang === "en"
                  ? "Tap to view low-stock items and restock."
                  : "Toca aquí para filtrar las prendas con stock en 1."}
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-red-600 text-white text-[11px] font-semibold shrink-0">
            {lang === "en" ? "View" : "Ver"} ({counts.LOW_STOCK})
          </span>
        </button>
      )}

      {/* Filter Bar (Secciones) */}
      <div className="bg-white/88 dark:bg-[#111625]/88 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-white/90 dark:border-white/10 p-3.5 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 sm:mx-0 sm:px-0 sm:flex-wrap">
          <button
            type="button"
            onClick={() => setStatusFilter("ALL")}
            className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
              statusFilter === "ALL"
                ? "bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12]"
                : "bg-[#F5F2EC] dark:bg-white/10 text-[#57534E] dark:text-[#D4D4D8]"
            }`}
          >
            {lang === "en" ? "All" : "Todos"} ({counts.ALL})
          </button>

          {/* Sección Activos: se señala en rojo cuando hay prendas con stock = 1 */}
          <button
            type="button"
            onClick={() => setStatusFilter("ACTIVO")}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
              statusFilter === "ACTIVO"
                ? counts.LOW_STOCK > 0
                  ? "bg-red-600 text-white shadow-sm"
                  : "bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12]"
                : counts.LOW_STOCK > 0
                  ? "bg-red-50 dark:bg-red-500/20 text-red-700 dark:text-red-200 border border-red-300 dark:border-red-500/40"
                  : "bg-[#F5F2EC] dark:bg-white/10 text-[#57534E] dark:text-[#D4D4D8]"
            }`}
          >
            {counts.LOW_STOCK > 0 && (
              <span className="w-2 h-2 rounded-full bg-current animate-ping" />
            )}
            <span>
              {lang === "en" ? "Active" : "Activos"} ({counts.ACTIVO})
            </span>
          </button>

          {/* Sección dedicada Stock acabándose (1) */}
          <button
            type="button"
            onClick={() => setStatusFilter("LOW_STOCK")}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
              statusFilter === "LOW_STOCK"
                ? "bg-red-600 text-white shadow-sm"
                : counts.LOW_STOCK > 0
                  ? "bg-red-50 dark:bg-red-500/20 text-red-700 dark:text-red-200 border border-red-300 dark:border-red-500/40"
                  : "bg-[#F5F2EC] dark:bg-white/10 text-[#57534E] dark:text-[#D4D4D8]"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>
              {lang === "en" ? "Low Stock (1)" : "Stock por acabar (1)"} ({counts.LOW_STOCK})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("EN_TRANSITO")}
            className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
              statusFilter === "EN_TRANSITO"
                ? "bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12]"
                : "bg-[#F5F2EC] dark:bg-white/10 text-[#57534E] dark:text-[#D4D4D8]"
            }`}
          >
            {lang === "en" ? "Transit" : "Tránsito"} ({counts.EN_TRANSITO})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("ARCHIVADO")}
            className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
              statusFilter === "ARCHIVADO"
                ? "bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12]"
                : "bg-[#F5F2EC] dark:bg-white/10 text-[#57534E] dark:text-[#D4D4D8]"
            }`}
          >
            {lang === "en" ? "Archived" : "Archiv."} ({counts.ARCHIVADO})
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#78716C] dark:text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-sm sm:text-xs focus:outline-none focus:border-[#141413] dark:focus:border-[#F59E0B]"
          />
        </div>
      </div>

      {/* MOBILE CARD VIEW (< md) */}
      <div className="md:hidden space-y-3">
        {filtered.map((p) => {
          const marginPct =
            isAdmin && p.salePriceUsd > 0 && p.costUsd > 0
              ? Math.round(((p.salePriceUsd - p.costUsd) / p.salePriceUsd) * 100)
              : 0;
          const isArchived = p.status === "ARCHIVADO";
          const isLowStock = p.status === "ACTIVO" && p.stock === 1;

          return (
            <div
              key={p.id}
              className={`bg-white/92 dark:bg-[#111625]/92 backdrop-blur-md rounded-2xl border p-3.5 shadow-sm space-y-3 ${
                isLowStock
                  ? "border-red-400 dark:border-red-500/60 ring-1 ring-red-400/30"
                  : "border-white/90 dark:border-white/10"
              } ${isArchived ? "opacity-75" : ""}`}
            >
              {isLowStock && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 text-[11px] font-bold text-red-700 dark:text-red-200">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 animate-pulse" />
                  <span>
                    {lang === "en"
                      ? "Stock running out — only 1 unit left!"
                      : "Stock acabándose — ¡queda solo 1 unidad!"}
                  </span>
                </div>
              )}

              <div className="flex gap-3">
                <img
                  src={p.enhancedImageUrl || p.originalImageUrl}
                  alt={p.title}
                  className="w-16 h-20 rounded-xl object-cover bg-[#F5EFE6] dark:bg-white/10 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-sm leading-tight line-clamp-2">{p.title}</p>
                    {p.status === "ACTIVO" &&
                      (isLowStock ? (
                        <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                          Activo (1)
                        </span>
                      ) : (
                        <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#F0FDFA] dark:bg-teal-500/20 text-[#0F766E] dark:text-teal-200 text-[10px] font-semibold">
                          Activo
                        </span>
                      ))}
                    {p.status === "EN_TRANSITO" && (
                      <button
                        type="button"
                        onClick={() => updateProduct(p.id, { status: "ACTIVO" })}
                        className="shrink-0 px-2 py-0.5 rounded-full bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-200 text-[10px] font-semibold"
                      >
                        Recibir EC
                      </button>
                    )}
                    {p.status === "ARCHIVADO" && (
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#F5F5F4] dark:bg-white/10 text-[#57534E] dark:text-[#A1A1AA] text-[10px] font-semibold">
                        Stock 0
                      </span>
                    )}
                  </div>

                  <p className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA] truncate">
                    {p.sku} · {p.brand}
                  </p>
                  <p className="text-xs text-[#57534E] dark:text-[#D4D4D8]">
                    {t("sizeLabel")} <strong>{p.size}</strong> · {p.color} · {p.material}
                  </p>

                  <div className="flex items-center gap-2 pt-0.5 font-mono">
                    <span className="text-sm font-bold">${p.salePriceUsd.toFixed(2)}</span>
                    {isAdmin && p.costUsd > 0 && (
                      <span className="text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                        (C: ${p.costUsd.toFixed(0)} ·{" "}
                        <strong className="text-[#0F766E] dark:text-[#2DD4BF]">{marginPct}%</strong>)
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#F0ECE6] dark:border-white/10">
                <div
                  className={`inline-flex items-center gap-2 border rounded-full px-2.5 py-1.5 ${
                    isLowStock
                      ? "border-red-300 bg-red-50 dark:bg-red-950/40 dark:border-red-500/40"
                      : "border-[#E2DBD1] dark:border-white/15 bg-[#FBF9F6] dark:bg-white/5"
                  }`}
                >
                  <button
                    type="button"
                    disabled={updatingId === p.id || p.stock <= 0}
                    onClick={() => updateProduct(p.id, { stock: p.stock - 1, note: "Ajuste -1" })}
                    className="p-1 disabled:opacity-30 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span
                    className={`font-mono text-sm font-bold min-w-6 text-center ${
                      isLowStock ? "text-red-600 dark:text-red-300" : ""
                    }`}
                  >
                    {p.stock}
                  </span>
                  <button
                    type="button"
                    disabled={updatingId === p.id}
                    onClick={() => updateProduct(p.id, { stock: p.stock + 1, note: "Reposición +1" })}
                    className="p-1 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLabelProduct(p)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#D6CFC5] dark:border-white/20 text-xs font-semibold active:scale-95"
                  >
                    <QrCode className="w-4 h-4" />
                    QR
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenInStudio(p.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] text-xs font-semibold active:scale-95"
                  >
                    <Wand2 className="w-4 h-4" />
                    Estudio IA
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* DESKTOP TABLE VIEW (md+) con nueva columna ALERTA STOCK */}
      <div className="hidden md:block bg-white/88 dark:bg-[#111625]/88 backdrop-blur-md rounded-3xl border border-white/90 dark:border-white/10 overflow-hidden shadow-md shadow-black/5">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FBF9F6]/90 dark:bg-white/5 border-b border-[#E8E3DC] dark:border-white/10 text-[11px] uppercase tracking-wider text-[#78716C] dark:text-[#A1A1AA]">
                <th className="py-3.5 px-4">{lang === "en" ? "Garment & SKU" : "Prenda & SKU"}</th>
                <th className="py-3.5 px-4">{lang === "en" ? "Details" : "Atributos"}</th>
                <th className="py-3.5 px-4">
                  {isAdmin
                    ? lang === "en"
                      ? "Buy / Sell (USD)"
                      : "Compra / Venta"
                    : lang === "en"
                      ? "Sale Price"
                      : "Precio Venta"}
                </th>
                <th className="py-3.5 px-4">{t("stockLabel")}</th>
                <th className="py-3.5 px-4">{lang === "en" ? "Status" : "Estado"}</th>
                <th className="py-3.5 px-4">
                  {lang === "en" ? "Stock Alert" : "Alerta Stock"}
                </th>
                <th className="py-3.5 px-4 text-right">{lang === "en" ? "Actions" : "Acciones"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE6] dark:divide-white/10 text-sm">
              {filtered.map((p) => {
                const marginPct =
                  isAdmin && p.salePriceUsd > 0 && p.costUsd > 0
                    ? Math.round(((p.salePriceUsd - p.costUsd) / p.salePriceUsd) * 100)
                    : 0;
                const isArchived = p.status === "ARCHIVADO";
                const isLowStock = p.status === "ACTIVO" && p.stock === 1;

                return (
                  <tr
                    key={p.id}
                    className={`transition-colors ${
                      isLowStock
                        ? "bg-red-50/55 dark:bg-red-950/20 hover:bg-red-50/90 dark:hover:bg-red-950/30"
                        : "hover:bg-[#FBF9F6]/70 dark:hover:bg-white/5"
                    } ${isArchived ? "opacity-70" : ""}`}
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.enhancedImageUrl || p.originalImageUrl}
                          alt={p.title}
                          className="w-12 h-14 rounded-xl object-cover bg-[#F5EFE6] dark:bg-white/10 border border-[#E8E3DC] dark:border-white/10 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold truncate max-w-[210px]">{p.title}</p>
                          <p className="font-mono text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                            {p.sku}
                          </p>
                          <p className="text-[11px] text-[#78716C] dark:text-[#A1A1AA]">{p.brand}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-xs text-[#57534E] dark:text-[#A1A1AA]">
                      <span className="font-semibold text-[#141413] dark:text-white">
                        {t("sizeLabel")} {p.size}
                      </span>
                      <span className="block">
                        {p.color} · {p.material}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-xs">
                      {isAdmin && (
                        <div className="text-[#78716C] dark:text-[#A1A1AA]">
                          {lang === "en" ? "Buy" : "Compra"}: ${p.costUsd.toFixed(2)}
                        </div>
                      )}
                      <div className="font-bold text-sm">${p.salePriceUsd.toFixed(2)}</div>
                      {isAdmin && p.costUsd > 0 && (
                        <span className="text-[10px] text-[#0F766E] dark:text-[#2DD4BF] font-semibold">
                          {lang === "en" ? "Margin" : "Margen"} {marginPct}%
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div
                        className={`inline-flex items-center gap-1.5 border rounded-full px-2 py-1 ${
                          isLowStock
                            ? "border-red-300 bg-red-50 dark:bg-red-950/40 dark:border-red-500/40"
                            : "border-[#E2DBD1] dark:border-white/15 bg-[#FBF9F6] dark:bg-white/5"
                        }`}
                      >
                        <button
                          type="button"
                          disabled={updatingId === p.id || p.stock <= 0}
                          onClick={() => updateProduct(p.id, { stock: p.stock - 1, note: "Ajuste -1" })}
                          className="p-0.5 disabled:opacity-30 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span
                          className={`font-mono text-xs font-bold min-w-5 text-center ${
                            isLowStock ? "text-red-600 dark:text-red-300" : ""
                          }`}
                        >
                          {p.stock}
                        </span>
                        <button
                          type="button"
                          disabled={updatingId === p.id}
                          onClick={() => updateProduct(p.id, { stock: p.stock + 1, note: "Reposición +1" })}
                          className="p-0.5 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </td>

                    {/* Columna ESTADO: Activo pasa a ROJO cuando stock === 1 */}
                    <td className="py-3.5 px-4">
                      {p.status === "ACTIVO" &&
                        (isLowStock ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-600 text-white text-[11px] font-bold shadow-xs">
                            <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                            {lang === "en" ? "Active" : "Activo"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F0FDFA] dark:bg-teal-500/20 text-[#0F766E] dark:text-teal-200 text-[11px] font-semibold border border-[#99F6E4] dark:border-teal-500/30">
                            <CheckCircle2 className="w-3 h-3" />
                            {lang === "en" ? "Active" : "Activo"}
                          </span>
                        ))}
                      {p.status === "EN_TRANSITO" && (
                        <button
                          type="button"
                          onClick={() => updateProduct(p.id, { status: "ACTIVO" })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-200 text-[11px] font-semibold border border-[#BFDBFE] dark:border-blue-500/30 cursor-pointer"
                        >
                          <Plane className="w-3 h-3" />
                          {lang === "en" ? "Receive EC" : "Recibir EC"}
                        </button>
                      )}
                      {p.status === "ARCHIVADO" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F5F4] dark:bg-white/10 text-[#57534E] dark:text-[#A1A1AA] text-[11px] font-medium">
                          <Archive className="w-3 h-3" />
                          {lang === "en" ? "Archived (0)" : "Archivado (0)"}
                        </span>
                      )}
                    </td>

                    {/* Nueva Columna ALERTA STOCK */}
                    <td className="py-3.5 px-4">
                      {isLowStock ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 dark:bg-red-500/20 text-red-700 dark:text-red-200 border border-red-300 dark:border-red-500/40 text-[11px] font-bold whitespace-nowrap">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 animate-pulse" />
                          {lang === "en" ? "Running out (1)" : "Stock acabándose (1)"}
                        </span>
                      ) : p.status === "ACTIVO" ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E] dark:text-[#2DD4BF]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {lang === "en" ? "Healthy" : "Stock OK"}
                        </span>
                      ) : p.status === "EN_TRANSITO" ? (
                        <span className="text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                          {lang === "en" ? "Incoming" : "En camino"}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                          {lang === "en" ? "Sold out" : "Agotado"}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setLabelProduct(p)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#D6CFC5] dark:border-white/20 hover:border-[#141413] dark:hover:border-[#F59E0B] text-xs font-semibold cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          QR
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenInStudio(p.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F2EDE6] dark:bg-white/10 hover:bg-[#141413] hover:text-white dark:hover:bg-[#F59E0B] dark:hover:text-[#090B12] text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          IA
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {labelProduct && (
        <LabelPrintModal
          product={labelProduct}
          storeName={storeName}
          onClose={() => setLabelProduct(null)}
        />
      )}
    </div>
  );
}
