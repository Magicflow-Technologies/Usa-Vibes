import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { enhancePhotoWithAI } from "@/lib/ai";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { productId, imageDataUrl, clientEnhancedDataUrl, title, style } = body as {
      productId?: string;
      imageDataUrl?: string;
      clientEnhancedDataUrl?: string;
      title?: string;
      style?: "crema" | "catalogo" | "editorial" | "redes";
    };

    if (productId) {
      const product = await prisma.product.findUnique({ where: { id: productId } });
      if (!product) {
        return NextResponse.json({ error: "Prenda no encontrada" }, { status: 404 });
      }

      // Si el navegador ya recortó el fondo con IA (@imgly/background-removal) y aplicó el fondo crema predeterminado
      if (clientEnhancedDataUrl && clientEnhancedDataUrl.startsWith("data:image/")) {
        const updated = await prisma.product.update({
          where: { id: product.id },
          data: {
            enhancedImageUrl: clientEnhancedDataUrl,
            aiEnhanced: true,
          },
        });
        return NextResponse.json({
          product: updated,
          enhancedImageUrl: clientEnhancedDataUrl,
          engine: "browser-ai-cream",
          notes: "Fondo eliminado con IA y reemplazado por el fondo crema uniforme (#F5EFE6) de USA Vibes.",
        });
      }

      const result = await enhancePhotoWithAI({
        imageDataUrl: product.originalImageUrl.startsWith("data:")
          ? product.originalImageUrl
          : imageDataUrl,
        originalUrl: product.originalImageUrl,
        title: product.title,
        style: style ?? "crema",
      });

      const updated = await prisma.product.update({
        where: { id: product.id },
        data: {
          enhancedImageUrl: result.enhancedImageUrl,
          aiEnhanced: true,
        },
      });

      return NextResponse.json({
        product: updated,
        enhancedImageUrl: result.enhancedImageUrl,
        engine: result.engine,
        notes: result.notes,
      });
    }

    if (!imageDataUrl) {
      return NextResponse.json({ error: "Se requiere productId o imageDataUrl" }, { status: 400 });
    }

    const result = await enhancePhotoWithAI({
      imageDataUrl,
      originalUrl: imageDataUrl,
      title: title || "Prenda",
      style: style ?? "crema",
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("[/api/ai/enhance-photo]", error);
    return NextResponse.json(
      { error: "No se pudo mejorar la foto con IA", details: String(error) },
      { status: 500 }
    );
  }
}
