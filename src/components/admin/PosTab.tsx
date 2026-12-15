"use client";

import React, { useMemo, useState } from "react";
import {
  ScanLine,
  ShoppingCart,
  Trash2,
  CheckCircle2,
  Archive,
  Plus,
  Minus,
  Banknote,
  Building2,
  Smartphone,
} from "lucide-react";
import type { ProductDTO } from "@/lib/types";
import { useAppPreferences } from "../AppPreferencesProvider";

interface PosTabProps {
  products: ProductDTO[];
  onSaleCompleted: () => Promise<void>;
}

interface PosTicketItem {
  product: ProductDTO;
  quantity: number;
}

export default function PosTab({ products, onSaleCompleted }: PosTabProps) {
  const { t } = useAppPreferences();
  const [skuInput, setSkuInput] = useState("");
  const [ticket, setTicket] = useState<PosTicketItem[]>([]);
  const [customerName, setCustomerName] = useState("Cliente Showroom Ecuador");
  const [paymentMethod, setPaymentMethod] = useState<"EFECTIVO" | "TRANSFERENCIA" | "PAYPHONE">("EFECTIVO");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    orderNumber: string;
    totalUsd: number;
    archived: Array<{ sku: string; title: string }>;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeProducts = useMemo(
    () => products.filter((p) => p.status === "ACTIVO" && p.stock > 0),
    [products]
  );

  function addProductToTicket(product: ProductDTO) {
    setErrorMsg(null);
    setFeedback(null);
    setTicket((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function handleScanSku(e: React.FormEvent) {
    e.preventDefault();
    const query = skuInput.trim().toLowerCase();
    if (!query) return;

    const found = activeProducts.find(
      (p) => p.sku.toLowerCase() === query || p.sku.toLowerCase().includes(query)
    );
    if (!found) {
      setErrorMsg(`No se encontró prenda activa con SKU "${skuInput.trim()}"`);
      return;
    }
    addProductToTicket(found);
    setSkuInput("");
  }

  function adjustQty(productId: string, delta: number) {
    setTicket((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const next = item.quantity + delta;
          if (next <= 0) return null;
          return { ...item, quantity: Math.min(next, item.product.stock) };
        })
        .filter((x): x is PosTicketItem => x !== null)
    );
  }

  const totalUsd = ticket.reduce((acc, i) => acc + i.product.salePriceUsd * i.quantity, 0);

  async function handleConfirmPosSale() {
    if (ticket.length === 0) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "POS_ECUADOR",
          paymentMethod,
          customerName: customerName.trim() || "Cliente Mostrador",
          shippingCity: "Local Ecuador",
          shippingUsd: 0,
          items: ticket.map((i) => ({
            productId: i.product.id,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Error registrando venta");
        return;
      }

      setFeedback({
        orderNumber: data.order.orderNumber,
        totalUsd: data.order.totalUsd,
        archived: data.archivedProducts ?? [],
      });
      setTicket([]);
      await onSaleCompleted();
    } finally {
      setSubmitting(false);
    }
  }

  const cardClass =
    "bg-white/88 dark:bg-[#111625]/88 backdrop-blur-md rounded-3xl border border-white/90 dark:border-white/10 shadow-md shadow-black/5";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
      {/* Atajo flotante móvil al ticket si hay ítems agregados */}
      {ticket.length > 0 && (
        <a
          href="#pos-ticket-mobile"
          className="lg:hidden sticky top-16 z-20 p-3 rounded-2xl bg-[#0F766E] text-white shadow-lg flex items-center justify-between text-xs font-semibold"
        >
          <span className="inline-flex items-center gap-2">
            <ShoppingCart className="w-4 h-4" />
            {ticket.reduce((a, i) => a + i.quantity, 0)} prenda(s) en ticket
          </span>
          <span className="font-mono font-bold">${totalUsd.toFixed(2)} · Ir a Cobrar ↓</span>
        </a>
      )}

      <div className="lg:col-span-7 space-y-4">
        <form onSubmit={handleScanSku} className={`p-4 flex flex-col sm:flex-row gap-3 ${cardClass}`}>
          <div className="relative flex-1">
            <ScanLine className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={skuInput}
              onChange={(e) => setSkuInput(e.target.value)}
              placeholder={t("scanSkuPlaceholder")}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 font-mono text-xs focus:outline-none focus:border-[#141413] dark:focus:border-[#F59E0B]"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] text-xs font-semibold cursor-pointer shrink-0"
          >
            {t("addBySkuBtn")}
          </button>
        </form>

        <div className={`p-5 space-y-4 ${cardClass}`}>
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#0F766E] dark:text-[#2DD4BF] font-bold">
                Paso 5 · POS Ecuador
              </span>
              <h3 className="font-serif text-2xl font-semibold">Stock Disponible</h3>
            </div>
            <span className="text-xs font-mono text-[#78716C] dark:text-[#A1A1AA]">
              {activeProducts.length} SKUs
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeProducts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => addProductToTicket(p)}
                className="flex items-center gap-3 p-3 rounded-2xl border border-[#E8E3DC] dark:border-white/10 bg-[#FBF9F6] dark:bg-white/5 hover:border-[#141413] dark:hover:border-[#F59E0B] transition-all text-left cursor-pointer"
              >
                <img
                  src={p.enhancedImageUrl || p.originalImageUrl}
                  alt={p.title}
                  className="w-14 h-16 rounded-xl object-cover bg-[#EAE4DA] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate">{p.title}</p>
                  <p className="font-mono text-[10px] text-[#78716C] dark:text-[#A1A1AA]">{p.sku}</p>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                      {t("sizeLabel")} {p.size} ·{" "}
                      <strong className={p.stock === 1 ? "text-[#D97706]" : "text-[#0F766E] dark:text-[#2DD4BF]"}>
                        {t("stockLabel")}: {p.stock}
                      </strong>
                    </span>
                    <span className="font-mono text-sm font-bold">${p.salePriceUsd.toFixed(2)}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Ticket POS */}
      <div id="pos-ticket-mobile" className={`lg:col-span-5 p-4 sm:p-6 space-y-4 sm:space-y-5 scroll-mt-20 ${cardClass}`}>
        <div className="flex items-center justify-between border-b border-[#F0ECE6] dark:border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            <h3 className="font-serif text-2xl font-semibold">{t("posTitle")}</h3>
          </div>
          <span className="text-xs font-mono text-[#78716C] dark:text-[#A1A1AA]">
            {ticket.length} ítem(s)
          </span>
        </div>

        {feedback && (
          <div className="p-4 rounded-2xl bg-[#F0FDFA] dark:bg-teal-950/60 border border-[#5EEAD4] dark:border-teal-500/40 space-y-2">
            <div className="flex items-center gap-2 text-[#115E59] dark:text-teal-200 font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5" />
              {feedback.orderNumber} (${feedback.totalUsd.toFixed(2)})
            </div>
            {feedback.archived.length > 0 && (
              <div className="p-2.5 rounded-xl bg-white dark:bg-white/10 text-xs text-[#0F766E] dark:text-teal-200 flex items-start gap-2">
                <Archive className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong>Auto-Archivado (Stock = 0):</strong>{" "}
                  {feedback.archived.map((a) => `${a.title} (${a.sku})`).join(", ")}
                </div>
              </div>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
            {errorMsg}
          </div>
        )}

        {ticket.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#78716C] dark:text-[#A1A1AA] bg-[#FBF9F6] dark:bg-white/5 rounded-2xl border border-dashed border-[#D6CFC5] dark:border-white/15">
            Escanea una etiqueta QR o haz clic en una prenda para descontar inventario.
          </div>
        ) : (
          <div className="space-y-2.5">
            {ticket.map((item) => (
              <div
                key={item.product.id}
                className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E8E3DC] dark:border-white/10"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{item.product.title}</p>
                  <p className="text-[11px] font-mono text-[#78716C] dark:text-[#A1A1AA]">
                    {item.product.sku} · Stock: {item.product.stock}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="inline-flex items-center border border-[#E2DBD1] dark:border-white/15 rounded-full bg-white dark:bg-white/10">
                    <button
                      type="button"
                      onClick={() => adjustQty(item.product.id, -1)}
                      className="p-1 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="px-2 font-mono text-xs font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      disabled={item.quantity >= item.product.stock}
                      onClick={() => adjustQty(item.product.id, 1)}
                      className="p-1 disabled:opacity-30 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <span className="font-mono text-xs font-bold min-w-14 text-right">
                    ${(item.product.salePriceUsd * item.quantity).toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustQty(item.product.id, -item.quantity)}
                    className="text-[#A8A29E] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-3 pt-2 border-t border-[#F0ECE6] dark:border-white/10">
          <div>
            <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
              Cliente
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "EFECTIVO" as const, label: "Efectivo", icon: Banknote },
              { id: "TRANSFERENCIA" as const, label: "Transfer.", icon: Building2 },
              { id: "PAYPHONE" as const, label: "PayPhone", icon: Smartphone },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaymentMethod(m.id)}
                className={`py-2 px-2 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 cursor-pointer ${
                  paymentMethod === m.id
                    ? "bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] border-transparent"
                    : "bg-[#FBF9F6] dark:bg-white/5 text-[#57534E] dark:text-[#D4D4D8] border-[#E2DBD1] dark:border-white/15"
                }`}
              >
                <m.icon className="w-4 h-4" />
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-sm font-medium text-[#57534E] dark:text-[#A1A1AA]">
              {t("totalLabel")}
            </span>
            <span className="font-mono text-2xl font-bold">${totalUsd.toFixed(2)} USD</span>
          </div>

          <button
            type="button"
            disabled={ticket.length === 0 || submitting}
            onClick={handleConfirmPosSale}
            className="w-full py-3.5 rounded-full bg-[#0F766E] text-white hover:bg-[#0D625B] text-sm font-semibold disabled:opacity-40 cursor-pointer"
          >
            {submitting ? t("processingBtn") : t("confirmSaleBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}
