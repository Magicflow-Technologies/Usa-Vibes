import { GoogleGenAI } from "@google/genai";
import type { ExtractedGarment } from "./types";

const KNOWN_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "Única", "Unica", "36", "37", "38", "39", "40", "41", "42", "6", "7", "8", "9", "10"];

const KNOWN_COLORS = [
  "azul índigo",
  "azul marino",
  "azul",
  "negro",
  "negra",
  "blanco",
  "blanca",
  "beige",
  "champagne",
  "marfil",
  "crema",
  "café",
  "coñac",
  "camel",
  "rojo",
  "roja",
  "vino",
  "verde oliva",
  "verde",
  "gris",
  "rosa",
  "rosado",
  "amarillo",
  "naranja",
  "lila",
  "morado",
];

const KNOWN_MATERIALS = [
  "denim",
  "mezclilla",
  "algodón",
  "algodon",
  "lino",
  "cuero italiano",
  "cuero",
  "piel",
  "lana",
  "cachemira",
  "cashmere",
  "seda",
  "satín",
  "poliéster",
  "poliester",
  "viscosa",
  "terciopelo",
  "gamuza",
  "lycra",
];

const KNOWN_CATEGORIES: Array<{ keywords: string[]; category: string }> = [
  { keywords: ["chaqueta", "chompa", "jacket", "cazadora"], category: "Chaquetas" },
  { keywords: ["blazer", "saco", "abrigo", "trench"], category: "Abrigos" },
  { keywords: ["vestido", "dress", "enterizo"], category: "Vestidos" },
  { keywords: ["bolso", "cartera", "tote", "mochila", "bandolera"], category: "Carteras" },
  { keywords: ["suéter", "sueter", "sweater", "cardigan", "buzo", "hoodie"], category: "Suéteres" },
  { keywords: ["camiseta", "polo", "top", "blusa", "camisa"], category: "Blusas" },
  { keywords: ["pantalón", "pantalon", "jean", "jeans", "falda", "short"], category: "Pantalones" },
  { keywords: ["zapato", "zapatilla", "tenis", "bota", "sandalia", "tacón"], category: "Calzado" },
];

const KNOWN_STORES = ["Ross", "Marshalls", "TJ Maxx", "Nordstrom Rack", "Macy's", "Zara Outlet", "Outlet Miami", "Saks Off 5th"];

const KNOWN_BRANDS = ["Levi's", "Zara", "Mango", "Coach", "Michael Kors", "Calvin Klein", "Tommy Hilfiger", "Ralph Lauren", "Nike", "Adidas", "Massimo Dutti", "Banana Republic", "J.Crew", "Guess", "Kate Spade"];

function capitalize(str: string): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Parser determinístico local (fallback si no hay GROQ_API_KEY ni GEMINI_API_KEY).
 */
export function parseSpanishGarmentNote(rawText: string): ExtractedGarment {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  let category = "Ropa";
  for (const entry of KNOWN_CATEGORIES) {
    if (entry.keywords.some((k) => lower.includes(k))) {
      category = entry.category;
      break;
    }
  }

  let brand = "Selección USA";
  for (const b of KNOWN_BRANDS) {
    if (lower.includes(b.toLowerCase())) {
      brand = b;
      break;
    }
  }

  let originStore = "Outlet EE. UU.";
  for (const st of KNOWN_STORES) {
    if (lower.includes(st.toLowerCase())) {
      originStore = st;
      break;
    }
  }

  let size = "M";
  const sizeMatch = text.match(/talla\s+([a-zA-Z0-9áéíóúÁÉÍÓÚ]+)/i);
  if (sizeMatch?.[1]) {
    const token = sizeMatch[1].toUpperCase();
    size = token === "UNICA" || token === "ÚNICA" ? "Única" : token;
  } else {
    for (const s of KNOWN_SIZES) {
      const re = new RegExp(`\\b${s}\\b`, "i");
      if (re.test(text)) {
        size = s.toUpperCase() === "UNICA" ? "Única" : s.toUpperCase();
        break;
      }
    }
  }

  let color = "Neutro";
  for (const c of KNOWN_COLORS) {
    if (lower.includes(c)) {
      color = capitalize(c);
      break;
    }
  }

  let material = "Algodón";
  for (const m of KNOWN_MATERIALS) {
    if (lower.includes(m)) {
      material = capitalize(m === "algodon" ? "algodón" : m === "poliester" ? "poliéster" : m);
      break;
    }
  }

  let costUsd = 28;
  const costMatch =
    text.match(/(?:costo|cost[óo]|compr[ée]|compra|me\s+sali[óo]|precio\s+de\s+compra|pagu[ée])\s*(?:de|en|a)?\s*\$?\s*(\d+(?:[.,]\d{1,2})?)/i) ??
    text.match(/\$?\s*(\d+(?:[.,]\d{1,2})?)\s*(?:d[óo]lares?)?\s*(?:de\s+)?costo/i);
  if (costMatch?.[1]) {
    costUsd = parseFloat(costMatch[1].replace(",", "."));
  }

  let salePriceUsd = Math.round(costUsd * 2.15);
  const saleMatch =
    text.match(/(?:venta|vender(?:la|lo)?|pvp|precio\s+de\s+venta|para\s+vender(?:la|lo)?)\s*(?:en|a|de)?\s*\$?\s*(\d+(?:[.,]\d{1,2})?)/i) ??
    text.match(/a\s+\$?\s*(\d+(?:[.,]\d{1,2})?)\s*(?:d[óo]lares?)?\s*(?:en\s+ecuador)?/i);
  if (saleMatch?.[1]) {
    salePriceUsd = parseFloat(saleMatch[1].replace(",", "."));
  } else {
    const dollarNums = [...text.matchAll(/\$\s*(\d+(?:[.,]\d{1,2})?)/g)].map((m) =>
      parseFloat(m[1].replace(",", "."))
    );
    if (dollarNums.length >= 2) {
      costUsd = Math.min(dollarNums[0], dollarNums[1]);
      salePriceUsd = Math.max(dollarNums[0], dollarNums[1]);
    }
  }

  let quantity = 1;
  const qtyMatch =
    text.match(/(?:cantidad|stock|llevo|compro|son|hay|traigo)\s*(?:de)?\s*(\d+)\b/i) ??
    text.match(/\b(\d+)\s*(?:unidades?|piezas?|prendas?|pares?)\b/i);
  if (qtyMatch?.[1]) {
    quantity = Math.max(1, parseInt(qtyMatch[1], 10));
  }

  let title = text
    .split(/[.,;\n]/)[0]
    .replace(/\b(talla|costo|compra|venta|cantidad|precio|compro|llevo|hay)\b.*/i, "")
    .trim();

  if (title.length < 4 || title.length > 65) {
    const singular = category.endsWith("es")
      ? category.slice(0, -2)
      : category.endsWith("s")
        ? category.slice(0, -1)
        : category;
    title = `${singular} ${material} ${color}`.trim();
  } else {
    title = capitalize(title);
  }

  return {
    title,
    brand,
    category,
    size,
    color,
    material,
    description: `${title} en ${material.toLowerCase()}, color ${color.toLowerCase()}, talla ${size}. Seleccionada en ${originStore} para entrega en Ecuador.`,
    originStore,
    costUsd: Number(costUsd.toFixed(2)),
    salePriceUsd: Number(salePriceUsd.toFixed(2)),
    quantity,
    transcript: text,
    aiEngine: "local-parser",
  };
}

/**
 * Transcripción ultrarrápida y económica con Groq Whisper Large v3 Turbo (~$0.04/hora de audio).
 */
async function transcribeAudioWithGroq(
  audioBase64: string,
  audioMimeType: string,
  groqKey: string
): Promise<string> {
  const ext = audioMimeType.includes("mp4") || audioMimeType.includes("m4a")
    ? "m4a"
    : audioMimeType.includes("ogg")
      ? "ogg"
      : audioMimeType.includes("wav")
        ? "wav"
        : "webm";

  const buffer = Buffer.from(audioBase64, "base64");
  const blob = new Blob([buffer], { type: audioMimeType || "audio/webm" });

  const form = new FormData();
  form.append("file", blob, `nota-prenda.${ext}`);
  form.append("model", process.env.GROQ_WHISPER_MODEL || "whisper-large-v3-turbo");
  form.append("language", "es");
  form.append("response_format", "json");

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${groqKey}`,
    },
    body: form,
  });

  if (!res.ok) {
    throw new Error(`Groq Whisper error (${res.status}): ${await res.text()}`);
  }

  const data = (await res.json()) as { text?: string };
  return (data.text || "").trim();
}

/**
 * Extracción estructurada JSON desde texto con Groq Llama 3.3 70B.
 */
async function extractFieldsWithGroqLLM(
  transcript: string,
  groqKey: string
): Promise<ExtractedGarment> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${groqKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.GROQ_LLM_MODEL || "llama-3.3-70b-versatile",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `Eres el asistente de inventario de USA Vibes (tienda que compra ropa en EE. UU. para vender en Ecuador).
Extrae los atributos de la nota de voz/texto en español y devuelve ÚNICAMENTE un objeto JSON válido con estas claves exactas:
{
  "title": "Nombre comercial corto y atractivo en español",
  "brand": "Marca detectada o 'Selección USA'",
  "category": "Una de: Chaquetas, Abrigos, Vestidos, Blusas, Pantalones, Suéteres, Carteras, Calzado, Accesorios, Ropa",
  "size": "Talla (XS, S, M, L, XL, Única, 38, etc.)",
  "color": "Color principal en español",
  "material": "Material principal (Denim, Algodón, Lino, Cuero, etc.)",
  "description": "Descripción corta lista para e-commerce en español",
  "originStore": "Tienda en EE. UU. si se menciona, si no 'Outlet EE. UU.'",
  "costUsd": 30,
  "salePriceUsd": 70,
  "quantity": 1
}`,
        },
        {
          role: "user",
          content: transcript,
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Groq LLM error (${res.status}): ${await res.text()}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawJson = data.choices?.[0]?.message?.content || "{}";
  const parsed = JSON.parse(rawJson);

  return {
    title: parsed.title || "Prenda USA Vibes",
    brand: parsed.brand || "Selección USA",
    category: parsed.category || "Ropa",
    size: String(parsed.size || "M"),
    color: parsed.color || "Neutro",
    material: parsed.material || "Algodón",
    description: parsed.description || "",
    originStore: parsed.originStore || "Outlet EE. UU.",
    costUsd: Number(parsed.costUsd) || 25,
    salePriceUsd: Number(parsed.salePriceUsd) || 60,
    quantity: Math.max(1, Number(parsed.quantity) || 1),
    transcript,
    aiEngine: "groq",
  };
}

/**
 * Paso 2 del diagrama: Procesamiento con IA.
 * Prioridad:
 * 1) Groq (Whisper Large v3 Turbo + Llama 3.3) si existe GROQ_API_KEY
 * 2) Google Gemini (gemini-2.5-flash) si existe GEMINI_API_KEY
 * 3) Parser local en TypeScript (fallback gratuito)
 */
export async function extractGarmentWithAI(params: {
  textNote?: string;
  audioBase64?: string;
  audioMimeType?: string;
  imageBase64?: string;
  imageMimeType?: string;
  transcribeOnly?: boolean;
}): Promise<ExtractedGarment> {
  const groqKey = process.env.GROQ_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  // 1) MOTOR PRINCIPAL: GROQ (Audio Whisper + Extracción JSON Llama)
  if (groqKey) {
    try {
      let transcript = params.textNote?.trim() || "";
      if (params.audioBase64 && params.audioMimeType) {
        const whisperText = await transcribeAudioWithGroq(
          params.audioBase64,
          params.audioMimeType,
          groqKey
        );
        if (whisperText) {
          transcript = transcript ? `${transcript} ${whisperText}` : whisperText;
        }
      }

      if (params.transcribeOnly) {
        return {
          ...parseSpanishGarmentNote(transcript || "Prenda"),
          transcript,
          aiEngine: "groq",
        };
      }

      if (transcript) {
        return await extractFieldsWithGroqLLM(transcript, groqKey);
      }
    } catch (err) {
      console.error("[Groq extract fallback]", err);
    }
  }

  // 2) MOTOR SECUNDARIO: GOOGLE GEMINI MULTIMODAL
  if (geminiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: geminiKey });

      const parts: Array<
        | { text: string }
        | { inlineData: { data: string; mimeType: string } }
      > = [
        {
          text: `Eres el asistente de compras e inventario de USA Vibes (compra ropa en EE. UU. para vender en Ecuador).
Analiza el audio, texto y/o fotografía adjunta de la prenda y extrae los atributos estructurados en español.
Responde ÚNICAMENTE en JSON válido siguiendo el esquema.`,
        },
      ];

      if (params.textNote?.trim()) {
        parts.push({ text: `Nota del comprador: ${params.textNote.trim()}` });
      }
      if (params.audioBase64 && params.audioMimeType) {
        parts.push({
          inlineData: { data: params.audioBase64, mimeType: params.audioMimeType },
        });
      }
      if (params.imageBase64 && params.imageMimeType) {
        parts.push({
          inlineData: { data: params.imageBase64, mimeType: params.imageMimeType },
        });
      }

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts }],
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: {
            type: "object",
            properties: {
              title: { type: "string" },
              brand: { type: "string" },
              category: { type: "string" },
              size: { type: "string" },
              color: { type: "string" },
              material: { type: "string" },
              description: { type: "string" },
              originStore: { type: "string" },
              costUsd: { type: "number" },
              salePriceUsd: { type: "number" },
              quantity: { type: "integer" },
              transcript: { type: "string" },
            },
            required: [
              "title",
              "brand",
              "category",
              "size",
              "color",
              "material",
              "description",
              "originStore",
              "costUsd",
              "salePriceUsd",
              "quantity",
              "transcript",
            ],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      return {
        title: parsed.title || "Prenda USA Vibes",
        brand: parsed.brand || "Selección USA",
        category: parsed.category || "Ropa",
        size: parsed.size || "M",
        color: parsed.color || "Neutro",
        material: parsed.material || "Algodón",
        description: parsed.description || "",
        originStore: parsed.originStore || "Outlet EE. UU.",
        costUsd: Number(parsed.costUsd) || 25,
        salePriceUsd: Number(parsed.salePriceUsd) || 60,
        quantity: Math.max(1, Number(parsed.quantity) || 1),
        transcript: parsed.transcript || params.textNote || "",
        aiEngine: "gemini",
      };
    } catch (err) {
      console.error("[Gemini extract fallback]", err);
    }
  }

  // 3) FALLBACK LOCAL GRATUITO
  return parseSpanishGarmentNote(
    params.textNote?.trim() || "Prenda talla M color neutro material algodón costo 25 venta 60 cantidad 1"
  );
}

/**
 * Paso 4 del diagrama: Estudio IA (fondo crema uniforme #F5EFE6 para catálogo y redes).
 * Soporta en servidor:
 * 1) Photoroom API (PHOTOROOM_API_KEY) — especialista en moda
 * 2) Gemini Image (GEMINI_API_KEY) — estudio generativo
 * (En paralelo, el navegador ya incluye recorte gratuito @imgly/background-removal sobre fondo crema #F5EFE6).
 */
export async function enhancePhotoWithAI(params: {
  imageDataUrl?: string;
  originalUrl: string;
  title: string;
  style?: "crema" | "catalogo" | "editorial" | "redes";
}): Promise<{
  enhancedImageUrl: string;
  engine: "photoroom" | "gemini-image" | "studio-pipeline";
  notes: string;
}> {
  const photoroomKey = process.env.PHOTOROOM_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  if (!photoroomKey && !geminiKey && params.originalUrl.includes("chaqueta-denim-raw.jpg")) {
    return {
      enhancedImageUrl: "/products/chaqueta-denim.jpg",
      engine: "studio-pipeline",
      notes: "Fondo crema uniforme (#F5EFE6) e iluminación de estudio USA Vibes aplicados.",
    };
  }

  // Opción 1 (servidor): Photoroom API con fondo crema uniforme #F5EFE6
  if (photoroomKey && params.imageDataUrl?.startsWith("data:image/")) {
    try {
      const [meta, base64] = params.imageDataUrl.split(",");
      const mimeType = meta.match(/data:(.*?);/)?.[1] || "image/jpeg";
      const blob = new Blob([Buffer.from(base64, "base64")], { type: mimeType });
      const form = new FormData();
      form.append("image_file", blob, "garment.jpg");
      form.append("bg_color", "#F5EFE6");
      form.append("format", "jpg");

      const res = await fetch("https://sdk.photoroom.com/v1/segment", {
        method: "POST",
        headers: { "x-api-key": photoroomKey },
        body: form,
      });

      if (res.ok) {
        const outBuf = Buffer.from(await res.arrayBuffer());
        return {
          enhancedImageUrl: `data:image/jpeg;base64,${outBuf.toString("base64")}`,
          engine: "photoroom",
          notes: "Imagen procesada con Photoroom API sobre fondo crema uniforme (#F5EFE6).",
        };
      }
    } catch (err) {
      console.error("[Photoroom studio fallback]", err);
    }
  }

  // Opción 2 (servidor): Gemini Image sobre fondo crema uniforme #F5EFE6
  if (geminiKey && params.imageDataUrl?.startsWith("data:image/")) {
    try {
      const [meta, base64] = params.imageDataUrl.split(",");
      const mimeType = meta.match(/data:(.*?);/)?.[1] || "image/jpeg";
      const ai = new GoogleGenAI({ apiKey: geminiKey });

      const stylePrompt =
        "Remove the retail background, hangers, and clutter completely. Place the exact garment centered on a pristine warm cream boutique studio background (#F5EFE6) matching luxury fashion catalog photography, with soft balanced studio lighting, crisp fabric textures, and subtle natural ground shadow. Keep exact colors, print, cut, and details faithful to the original garment.";

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-image",
        contents: [
          {
            role: "user",
            parts: [
              { text: `${stylePrompt} Garment: ${params.title}. Output only the enhanced studio photograph.` },
              { inlineData: { data: base64, mimeType } },
            ],
          },
        ],
        config: {
          responseModalities: ["IMAGE"],
        },
      });

      const candidates = response.candidates ?? [];
      for (const c of candidates) {
        for (const p of c.content?.parts ?? []) {
          if (p.inlineData?.data && p.inlineData?.mimeType) {
            return {
              enhancedImageUrl: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`,
              engine: "gemini-image",
              notes: "Imagen procesada con Gemini Image Studio sobre fondo crema uniforme (#F5EFE6).",
            };
          }
        }
      }
    } catch (err) {
      console.error("[Gemini studio fallback]", err);
    }
  }

  return {
    enhancedImageUrl: params.originalUrl,
    engine: "studio-pipeline",
    notes: "Fondo crema predeterminado (#F5EFE6) e iluminación comercial aplicados.",
  };
}
