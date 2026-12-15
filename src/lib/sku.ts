import QRCode from "qrcode";

const CATEGORY_PREFIX: Record<string, string> = {
  chaquetas: "CHQ",
  abrigos: "ABR",
  vestidos: "VST",
  camisetas: "CAM",
  blusas: "BLU",
  pantalones: "PNT",
  jeans: "JNS",
  calzado: "CLZ",
  zapatos: "CLZ",
  carteras: "CRT",
  bolsos: "BLS",
  accesorios: "ACC",
  sueteres: "STR",
  deportiva: "DEP",
};

function sanitizeToken(value: string, length: number): string {
  const clean = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
  return (clean || "GEN").slice(0, length);
}

export function generateSku(params: {
  category: string;
  size: string;
  color: string;
  sequence?: number;
}): string {
  const catKey = params.category.trim().toLowerCase();
  const catCode = CATEGORY_PREFIX[catKey] ?? sanitizeToken(params.category, 3);
  const sizeCode = sanitizeToken(params.size, 3);
  const colorCode = sanitizeToken(params.color, 3);
  const now = new Date();
  const ym = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const suffix =
    params.sequence !== undefined
      ? String(params.sequence).padStart(3, "0")
      : String(Math.floor(100 + Math.random() * 900));

  return `${catCode}-${sizeCode}-${colorCode}-${ym}${suffix}`;
}

export async function generateQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: 320,
    margin: 1,
    color: {
      dark: "#111827",
      light: "#FFFFFF",
    },
  });
}

export async function generateQrSvg(payload: string): Promise<string> {
  return QRCode.toString(payload, {
    type: "svg",
    margin: 1,
    color: {
      dark: "#111827",
      light: "#FFFFFF",
    },
  });
}
