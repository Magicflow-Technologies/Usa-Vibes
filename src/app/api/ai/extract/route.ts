import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { extractGarmentWithAI } from "@/lib/ai";
import { findSimilarActiveProducts } from "@/lib/dedup";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      textNote,
      audioBase64,
      audioMimeType,
      imageBase64,
      imageMimeType,
      transcribeOnly,
    } = body as {
      textNote?: string;
      audioBase64?: string;
      audioMimeType?: string;
      imageBase64?: string;
      imageMimeType?: string;
      transcribeOnly?: boolean;
    };

    if (!textNote?.trim() && !audioBase64 && !imageBase64) {
      return NextResponse.json(
        { error: "Envía al menos una nota de texto, un audio o una foto de la prenda." },
        { status: 400 }
      );
    }

    if (transcribeOnly) {
      if ((!process.env.GROQ_API_KEY && !process.env.GEMINI_API_KEY) || !audioBase64) {
        return NextResponse.json({ transcript: textNote?.trim() || "" });
      }
      const extractedPreview = await extractGarmentWithAI({
        textNote,
        audioBase64,
        audioMimeType,
        transcribeOnly: true,
      });
      return NextResponse.json({ transcript: extractedPreview.transcript || "" });
    }

    // 1. Transcripción y extracción estructurada con IA
    const extracted = await extractGarmentWithAI({
      textNote,
      audioBase64,
      audioMimeType,
      imageBase64,
      imageMimeType,
    });

    // 2. Filtro Anti-Duplicados SOLO sobre productos con stock activo (> 0) y no archivados
    const activeProducts = await prisma.product.findMany({
      where: {
        stock: { gt: 0 },
        status: { not: "ARCHIVADO" },
      },
      select: {
        id: true,
        sku: true,
        title: true,
        brand: true,
        category: true,
        size: true,
        color: true,
        material: true,
        stock: true,
        costUsd: true,
        salePriceUsd: true,
        originalImageUrl: true,
        enhancedImageUrl: true,
      },
    });

    const duplicates = findSimilarActiveProducts(
      {
        title: extracted.title,
        brand: extracted.brand,
        category: extracted.category,
        size: extracted.size,
        color: extracted.color,
        material: extracted.material,
      },
      activeProducts
    );

    return NextResponse.json({
      extracted,
      duplicates,
      hasDuplicates: duplicates.length > 0,
    });
  } catch (error) {
    console.error("[/api/ai/extract]", error);
    return NextResponse.json(
      { error: "Error procesando la captura con IA", details: String(error) },
      { status: 500 }
    );
  }
}
