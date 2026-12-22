"use client";

import React, { useEffect, useState } from "react";
import { Printer, Download, X, QrCode } from "lucide-react";
import type { ProductDTO } from "@/lib/types";

interface LabelPrintModalProps {
  product: ProductDTO;
  storeName: string;
  initialQrDataUrl?: string | null;
  onClose: () => void;
}

export default function LabelPrintModal({
  product,
  storeName,
  initialQrDataUrl,
  onClose,
}: LabelPrintModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(initialQrDataUrl ?? null);
  const [layout, setLayout] = useState<"thermal" | "a4">("thermal");
  const [copies, setCopies] = useState<number>(Math.max(1, Math.min(product.stock || 1, 8)));

  useEffect(() => {
    if (qrDataUrl) return;
    let active = true;
    fetch(`/api/products/${product.id}`)
      .then((r) => r.json())
      .then((d) => {
        if (active && d.qrDataUrl) setQrDataUrl(d.qrDataUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [product.id, qrDataUrl]);

  function handleDownloadQr() {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `QR-${product.sku}.png`;
    link.click();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#111625] text-[#141413] dark:text-[#F5F5F4] rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto shadow-2xl border border-[#E8E3DC] dark:border-white/15 pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E8E3DC] dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5" />
            <div>
              <h3 className="font-serif text-xl font-semibold">Etiqueta SKU / QR para Envío</h3>
              <p className="text-xs text-[#78716C] dark:text-[#A1A1AA]">
                Lista para imprimir en EE. UU. y escanear al llegar a Ecuador
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-[#F5F2EC] dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Format Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FBF9F6] dark:bg-white/5 p-3.5 rounded-xl border border-[#E8E3DC] dark:border-white/10">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLayout("thermal")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  layout === "thermal"
                    ? "bg-[#141413] text-white"
                    : "bg-white border border-[#E2DBD1] text-[#57534E]"
                }`}
              >
                Sticker Térmico (50×30mm)
              </button>
              <button
                type="button"
                onClick={() => setLayout("a4")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  layout === "a4"
                    ? "bg-[#141413] text-white"
                    : "bg-white border border-[#E2DBD1] text-[#57534E]"
                }`}
              >
                Planilla A4 ({copies} etiquetas)
              </button>
            </div>

            {layout === "a4" && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#78716C]">Copias:</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={copies}
                  onChange={(e) => setCopies(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                  className="w-14 px-2 py-1 rounded-md border border-[#E2DBD1] bg-white font-mono text-center"
                />
              </div>
            )}
          </div>

          {/* Printable Preview Area */}
          <div className="flex justify-center bg-[#F4F1EC] dark:bg-black/30 p-6 rounded-xl border border-dashed border-[#D6CFC5] dark:border-white/15 max-h-[380px] overflow-y-auto text-[#141413]">
            <div id="printable-label-area" className="w-full flex justify-center">
              {layout === "thermal" ? (
                <div className="w-full max-w-[300px] bg-white rounded-xl border-2 border-[#141413] p-3.5 sm:p-4 flex items-center gap-3 sm:gap-4 shadow-xs">
                  <div className="w-24 h-24 shrink-0 bg-white border border-[#E8E3DC] rounded-lg flex items-center justify-center p-1">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} alt={`QR ${product.sku}`} className="w-full h-full" />
                    ) : (
                      <span className="text-[10px] text-[#A8A29E]">Generando...</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <img
                      src="/brand/logo-transparent.png"
                      alt={storeName}
                      className="h-6 w-auto object-contain"
                    />
                    <p className="text-xs font-semibold leading-tight line-clamp-2">
                      {product.title}
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      Talla <strong className="text-[#141413]">{product.size}</strong> · {product.color}
                    </p>
                    <div className="pt-1 border-t border-[#E8E3DC] flex items-center justify-between">
                      <span className="font-mono text-[10px] font-semibold">{product.sku}</span>
                      <span className="font-mono text-sm font-bold">
                        ${product.salePriceUsd.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 w-full max-w-xl">
                  {Array.from({ length: copies }).map((_, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-lg border border-[#141413] p-3 flex items-center gap-3"
                    >
                      <div className="w-16 h-16 shrink-0">
                        {qrDataUrl && <img src={qrDataUrl} alt={product.sku} className="w-full h-full" />}
                      </div>
                      <div className="min-w-0 flex-1 text-[10px]">
                        <img
                          src="/brand/logo-transparent.png"
                          alt={storeName}
                          className="h-4 w-auto object-contain mb-0.5"
                        />
                        <p className="font-semibold text-xs truncate">{product.title}</p>
                        <p>
                          Talla {product.size} · {product.color}
                        </p>
                        <div className="flex justify-between font-mono font-bold mt-1">
                          <span>{product.sku}</span>
                          <span>${product.salePriceUsd.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleDownloadQr}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#D6CFC5] text-xs font-medium hover:border-[#141413] cursor-pointer disabled:opacity-40"
            >
              <Download className="w-4 h-4" />
              Descargar QR PNG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#141413] text-white hover:bg-[#292524] text-xs font-medium cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Imprimir Etiqueta
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
