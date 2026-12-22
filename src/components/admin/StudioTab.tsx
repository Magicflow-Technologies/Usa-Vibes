"use client";

import React, { useMemo, useState } from "react";
import { Wand2, Download, Sparkles, CheckCircle2, Share2, Image as ImageIcon } from "lucide-react";
import type { ProductDTO } from "@/lib/types";
import { enhanceGarmentToCreamStudio } from "@/lib/clientStudio";
import { useAppPreferences } from "../AppPreferencesProvider";

interface StudioTabProps {
  products: ProductDTO[];
  storeName: string;
  initialProductId?: string | null;
  onInventoryUpdated: () => Promise<void>;
}

export default function StudioTab({
  products,
  storeName,
  initialProductId,
  onInventoryUpdated,
}: StudioTabProps) {
  const { t } = useAppPreferences();
  const [selectedId, setSelectedId] = useState<string>(
    initialProductId || products[0]?.id || ""
  );
  const [includePriceOverlay, setIncludePriceOverlay] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedId) ?? products[0] ?? null,
    [products, selectedId]
  );

  async function handleEnhance() {
    if (!selectedProduct) return;
    setProcessing(true);
    setNotice(null);
    setProgressLabel("Preparando Estudio IA (Fondo Crema)...");
    try {
      const clientEnhancedDataUrl = await enhanceGarmentToCreamStudio(
        selectedProduct.originalImageUrl,
        (stepText) => setProgressLabel(stepText)
      );

      setProgressLabel("Guardando imagen en catálogo...");
      const res = await fetch("/api/ai/enhance-photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct.id,
          style: "crema",
          clientEnhancedDataUrl: clientEnhancedDataUrl ?? undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotice(
          data.notes ||
            "Fondo eliminado y reemplazado por el fondo crema predeterminado de USA Vibes."
        );
        await onInventoryUpdated();
      }
    } finally {
      setProcessing(false);
      setProgressLabel(null);
    }
  }

  function handleDownloadCleanPhoto() {
    if (!selectedProduct) return;
    const src = selectedProduct.enhancedImageUrl || selectedProduct.originalImageUrl;
    const a = document.createElement("a");
    a.href = src;
    a.download = `${selectedProduct.sku}-estudio-ia.jpg`;
    a.click();
  }

  async function handleDownloadSocialCard() {
    if (!selectedProduct) return;
    const src = selectedProduct.enhancedImageUrl || selectedProduct.originalImageUrl;

    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.src = src;

    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("No se pudo cargar la imagen"));
    });

    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, "#FDF6E6");
    grad.addColorStop(0.55, "#FFF9EE");
    grad.addColorStop(1, "#F7ECDA");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Estampar logo oficial de USA Vibes en la cabecera del Post 4:5
    try {
      const logoImg = new window.Image();
      logoImg.crossOrigin = "anonymous";
      logoImg.src = "/brand/logo-transparent.png";
      await new Promise<void>((resolve, reject) => {
        logoImg.onload = () => resolve();
        logoImg.onerror = () => reject(new Error("Logo load failed"));
      });
      const logoH = 112;
      const logoW = Math.round((logoImg.width / logoImg.height) * logoH);
      ctx.drawImage(logoImg, (1080 - logoW) / 2, 26, logoW, logoH);
    } catch {
      ctx.fillStyle = "#2B2927";
      ctx.font = "600 40px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(storeName.toUpperCase(), 540, 86);
    }

    const frameX = 80;
    const frameY = 156;
    const frameW = 920;
    const frameH = 920;

    const scale = Math.max(frameW / img.width, frameH / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const drawX = frameX + (frameW - drawW) / 2;
    const drawY = frameY + (frameH - drawH) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(frameX, frameY, frameW, frameH, 32);
    ctx.clip();
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();

    ctx.textAlign = "left";
    ctx.fillStyle = "#78716C";
    ctx.font = "600 22px sans-serif";
    ctx.fillText(
      `${selectedProduct.brand.toUpperCase()}  ·  TALLA ${selectedProduct.size}  ·  ${selectedProduct.color.toUpperCase()}`,
      84,
      1150
    );

    ctx.fillStyle = "#141413";
    ctx.font = "600 44px Georgia, serif";
    ctx.fillText(selectedProduct.title.slice(0, 34), 84, 1210);

    ctx.fillStyle = "#57534E";
    ctx.font = "500 22px monospace";
    ctx.fillText(`SKU: ${selectedProduct.sku}`, 84, 1260);

    if (includePriceOverlay) {
      ctx.textAlign = "right";
      ctx.fillStyle = "#141413";
      ctx.beginPath();
      ctx.roundRect(760, 1130, 240, 115, 24);
      ctx.fill();

      ctx.fillStyle = "#FFFBF5";
      ctx.font = "700 46px monospace";
      ctx.fillText(`$${selectedProduct.salePriceUsd.toFixed(0)}`, 972, 1194);
      ctx.font = "600 18px sans-serif";
      ctx.fillStyle = "#FDE68A";
      ctx.fillText("USD · ENVÍO EC", 972, 1226);
    }

    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `${selectedProduct.sku}-redes-sociales.png`;
    link.click();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
      {/* Selector horizontal rápido en celular (< lg) */}
      <div className="lg:hidden bg-white/88 dark:bg-[#111625]/88 backdrop-blur-md rounded-2xl border border-white/90 dark:border-white/10 p-3 space-y-2.5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#0F766E] dark:text-[#2DD4BF] font-bold">
            Paso 4 · Selecciona prenda
          </span>
          <span className="text-[11px] font-mono text-[#78716C] dark:text-[#A1A1AA]">
            {products.length} ítems
          </span>
        </div>
        <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {products.map((p) => {
            const active = selectedProduct?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedId(p.id);
                  setNotice(null);
                }}
                className={`shrink-0 w-24 p-1.5 rounded-xl border text-left transition-all ${
                  active
                    ? "bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] border-transparent"
                    : "bg-[#FBF9F6] dark:bg-white/5 border-[#E8E3DC] dark:border-white/10"
                }`}
              >
                <img
                  src={p.enhancedImageUrl || p.originalImageUrl}
                  alt={p.title}
                  className="w-full h-20 object-cover rounded-lg"
                />
                <p className="text-[10px] font-semibold truncate mt-1">{p.title}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selector de prendas vertical en escritorio (lg+) */}
      <div className="hidden lg:block lg:col-span-4 bg-white/88 dark:bg-[#111625]/88 backdrop-blur-md rounded-3xl border border-white/90 dark:border-white/10 p-4 space-y-3 max-h-[680px] overflow-y-auto shadow-md shadow-black/5">
        <div className="px-1">
          <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#0F766E] dark:text-[#2DD4BF] font-bold">
            Paso 4 · Estudio IA
          </span>
          <h2 className="font-serif text-2xl font-semibold">{t("studioTitle")}</h2>
          <p className="text-xs text-[#78716C] dark:text-[#A1A1AA] mt-0.5">{t("studioSubtitle")}</p>
        </div>

        <div className="space-y-2">
          {products.map((p) => {
            const active = selectedProduct?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedId(p.id);
                  setNotice(null);
                }}
                className={`w-full p-2.5 rounded-2xl border flex items-center gap-3 text-left transition-all cursor-pointer ${
                  active
                    ? "bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] border-transparent"
                    : "bg-[#FBF9F6] dark:bg-white/5 border-[#E8E3DC] dark:border-white/10 hover:border-[#141413] dark:hover:border-white/30"
                }`}
              >
                <img
                  src={p.enhancedImageUrl || p.originalImageUrl}
                  alt={p.title}
                  className="w-12 h-14 object-cover rounded-xl bg-[#EAE4DA] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate">{p.title}</p>
                  <p className={`text-[11px] font-mono ${active ? "opacity-80" : "text-[#78716C] dark:text-[#A1A1AA]"}`}>
                    {p.sku} · {t("sizeLabel")} {p.size}
                  </p>
                  <div className="mt-1">
                    {p.aiEnhanced ? (
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#0F766E] bg-[#CCFBF1] px-2 py-0.5 rounded-full font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        Lista Redes
                      </span>
                    ) : (
                      <span className="text-[10px] text-[#B45309] bg-[#FEF3C7] px-2 py-0.5 rounded-full font-semibold">
                        Pendiente IA
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Área de Estudio */}
      <div className="lg:col-span-8 bg-white/88 dark:bg-[#111625]/88 backdrop-blur-md rounded-3xl border border-white/90 dark:border-white/10 p-5 sm:p-6 space-y-5 shadow-md shadow-black/5">
        {selectedProduct ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F0ECE6] dark:border-white/10 pb-4">
              <div>
                <p className="text-xs font-mono text-[#78716C] dark:text-[#A1A1AA]">
                  {selectedProduct.sku} · {storeName}
                </p>
                <h3 className="font-serif text-2xl sm:text-3xl font-semibold">
                  {selectedProduct.title}
                </h3>
              </div>

              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F5EFE6] border border-[#E5DAC8] text-[#57534E] text-xs font-semibold">
                <span className="w-3.5 h-3.5 rounded-full bg-[#F5EFE6] border border-[#C7B9A5]" />
                Fondo Crema (Predeterminado)
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-5">
              <div className="space-y-1.5 sm:space-y-2">
                <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#A1A1AA]">
                  Original
                </span>
                <div className="aspect-[3/4] sm:aspect-[4/5] rounded-2xl overflow-hidden bg-[#F4F1EC] dark:bg-white/5 border border-[#E8E3DC] dark:border-white/10">
                  <img
                    src={selectedProduct.originalImageUrl}
                    alt="Original"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="space-y-1.5 sm:space-y-2">
                <div className="flex items-center justify-between text-[10px] sm:text-xs">
                  <span className="font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#2DD4BF] inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    Estudio IA
                  </span>
                  <span className="hidden sm:inline font-mono text-[10px] text-[#78716C] dark:text-[#A1A1AA]">
                    1080×1350 (IG/WA)
                  </span>
                </div>
                <div className="relative aspect-[3/4] sm:aspect-[4/5] rounded-2xl overflow-hidden bg-[#FDF6E6] dark:bg-[#181E30] border-2 border-[#0F766E]/35 flex items-center justify-center">
                  {selectedProduct.enhancedImageUrl ? (
                    <>
                      <img
                        src={selectedProduct.enhancedImageUrl}
                        alt="Estudio IA"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 sm:top-3 inset-x-2 sm:inset-x-3 flex items-center justify-between gap-1">
                        <div className="px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg sm:rounded-xl bg-[#FDF6E6]/95 border border-[#F1A9A7]/50 shadow-xs">
                          <img
                            src="/brand/logo-transparent.png"
                            alt={storeName}
                            className="h-4 sm:h-6 w-auto object-contain"
                          />
                        </div>
                        {includePriceOverlay && (
                          <span className="px-2 sm:px-3 py-0.5 sm:py-1 rounded-full bg-[#2B2927] text-[#FDF6E6] font-mono text-[10px] sm:text-xs font-bold shrink-0">
                            ${selectedProduct.salePriceUsd.toFixed(0)} · {selectedProduct.size}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="text-center p-3 sm:p-6 space-y-1.5">
                      <ImageIcon className="w-8 h-8 sm:w-10 sm:h-10 text-[#A8A29E] mx-auto" />
                      <p className="text-xs sm:text-sm font-semibold">Sin mejorar</p>
                      <p className="hidden sm:block text-xs text-[#78716C] dark:text-[#A1A1AA]">
                        Pulsa &ldquo;{t("enhanceBtn")}&rdquo; para prepararla para redes sociales.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {notice && (
              <div className="p-3.5 rounded-xl bg-[#F0FDFA] dark:bg-teal-950/60 border border-[#99F6E4] dark:border-teal-500/40 text-xs text-[#115E59] dark:text-teal-200">
                {notice}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#F0ECE6] dark:border-white/10">
              <label className="inline-flex items-center gap-2 text-xs text-[#57534E] dark:text-[#D4D4D8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePriceOverlay}
                  onChange={(e) => setIncludePriceOverlay(e.target.checked)}
                />
                {t("includePriceLabel")}
              </label>

              <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  disabled={processing}
                  onClick={handleEnhance}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 sm:py-2.5 rounded-full bg-[#0F766E] text-white hover:bg-[#0D625B] text-sm sm:text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <Wand2 className="w-4 h-4" />
                  {processing ? progressLabel || t("enhancingBtn") : t("enhanceBtn")}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSocialCard}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 sm:py-2.5 rounded-full bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] text-sm sm:text-xs font-semibold cursor-pointer"
                >
                  <Share2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  {t("downloadSocialBtn")}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCleanPhoto}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 sm:py-2.5 rounded-full border border-[#D6CFC5] dark:border-white/20 text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t("downloadCleanBtn")}
                </button>
              </div>
            </div>
          </>
        ) : (
          <p className="text-sm text-[#78716C]">No hay productos registrados todavía.</p>
        )}
      </div>
    </div>
  );
}
