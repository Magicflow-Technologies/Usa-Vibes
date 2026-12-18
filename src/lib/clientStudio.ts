"use client";

/**
 * Fondo crema uniforme predeterminado de USA Vibes (#F5EFE6)
 * Quita el fondo real con IA (@imgly/background-removal) y coloca la prenda
 * centrada sobre un estudio crema cálido con iluminación suave y sombra sutil.
 */
export const USA_VIBES_CREAM_BG = "#FDF6E6";

/**
 * Comprime fotos pesadas de cámara de celular (12MP / 5-8MB) a máx 1200px JPEG (~150KB)
 * para subida instantánea en 4G/5G y recorte IA fluido sin saturar memoria del teléfono.
 */
export async function compressMobilePhoto(
  file: File,
  maxDimension = 1200,
  quality = 0.86
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageFromSrc(objectUrl);
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const scale = Math.min(1, maxDimension / Math.max(w, h));
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");

    ctx.drawImage(img, 0, 0, targetW, targetH);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const [, base64 = ""] = dataUrl.split(",");
    return { dataUrl, base64, mimeType: "image/jpeg" };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function loadImageFromSrc(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Recorta el fondo transparente sobrante para centrar la prenda con proporciones de catálogo.
 */
function getOpaqueBounds(img: HTMLImageElement): {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
} {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext("2d");
  if (!ctx) return { sx: 0, sy: 0, sw: c.width, sh: c.height };

  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 24) {
        found = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!found || maxX <= minX || maxY <= minY) {
    return { sx: 0, sy: 0, sw: width, sh: height };
  }

  const pad = Math.round(Math.min(width, height) * 0.02);
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(width - sx, maxX - minX + pad * 2);
  const sh = Math.min(height - sy, maxY - minY + pad * 2);
  return { sx, sy, sw, sh };
}

export async function enhanceGarmentToCreamStudio(
  sourceImageUrl: string,
  onProgress?: (label: string) => void
): Promise<string | null> {
  // Para la foto demo local ya existe su estudio crema dedicado en servidor
  if (sourceImageUrl.includes("chaqueta-denim-raw.jpg")) {
    return null;
  }

  try {
    onProgress?.("Recortando fondo con IA...");
    const { removeBackground } = await import("@imgly/background-removal");

    const cutoutBlob = await removeBackground(sourceImageUrl, {
      output: { format: "image/png", quality: 0.92 },
    });

    onProgress?.("Aplicando fondo crema e iluminación de estudio...");
    const cutoutUrl = URL.createObjectURL(cutoutBlob);
    try {
      const cutoutImg = await loadImageFromSrc(cutoutUrl);
      const bounds = getOpaqueBounds(cutoutImg);

      // Lienzo 4:5 de catálogo de alta calidad (960 x 1200)
      const W = 960;
      const H = 1200;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      // 1. Fondo crema cálido uniforme (#FDF6E6, exacto al logo oficial de USA Vibes) con iluminación suave de estudio
      const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
      baseGrad.addColorStop(0, "#FFFBF2");
      baseGrad.addColorStop(0.55, "#FDF6E6");
      baseGrad.addColorStop(1, "#F5EBD7");
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, W, H);

      // Halo central suave tipo softbox fotográfico
      const softbox = ctx.createRadialGradient(W * 0.5, H * 0.42, 60, W * 0.5, H * 0.48, W * 0.68);
      softbox.addColorStop(0, "rgba(255, 253, 249, 0.72)");
      softbox.addColorStop(1, "rgba(245, 239, 230, 0)");
      ctx.fillStyle = softbox;
      ctx.fillRect(0, 0, W, H);

      // 2. Escalar prenda recortada manteniendo margen elegante (80% del alto / 82% del ancho)
      const maxW = W * 0.82;
      const maxH = H * 0.8;
      const scale = Math.min(maxW / bounds.sw, maxH / bounds.sh);
      const drawW = bounds.sw * scale;
      const drawH = bounds.sh * scale;
      const drawX = (W - drawW) / 2;
      const drawY = (H - drawH) / 2 - H * 0.015;

      // 3. Sombra suave realista en la base
      ctx.save();
      ctx.fillStyle = "rgba(68, 56, 44, 0.11)";
      ctx.filter = "blur(26px)";
      ctx.beginPath();
      ctx.ellipse(W / 2, drawY + drawH - 12, drawW * 0.34, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4. Dibujar prenda recortada con leve realce de luz y nitidez comercial
      ctx.save();
      ctx.filter = "brightness(1.04) contrast(1.04) saturate(1.03)";
      ctx.shadowColor = "rgba(45, 36, 28, 0.12)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 14;
      ctx.drawImage(
        cutoutImg,
        bounds.sx,
        bounds.sy,
        bounds.sw,
        bounds.sh,
        drawX,
        drawY,
        drawW,
        drawH
      );
      ctx.restore();

      return canvas.toDataURL("image/jpeg", 0.9);
    } finally {
      URL.revokeObjectURL(cutoutUrl);
    }
  } catch (err) {
    console.warn("[clientStudio fallback]", err);
    return null;
  }
}
