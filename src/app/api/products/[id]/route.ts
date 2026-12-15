import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateQrDataUrl } from "@/lib/sku";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const product = await prisma.product.findFirst({
    where: {
      OR: [{ id }, { sku: id }],
    },
    include: {
      movements: {
        orderBy: { createdAt: "desc" },
        take: 15,
      },
    },
  });

  if (!product) {
    return NextResponse.json({ error: "Prenda no encontrada" }, { status: 404 });
  }

  const qrDataUrl = await generateQrDataUrl(product.sku);
  return NextResponse.json({ product, qrDataUrl });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Prenda no encontrada" }, { status: 404 });
    }

    const data: Record<string, unknown> = {};
    if (typeof body.title === "string") data.title = body.title;
    if (typeof body.salePriceUsd === "number") data.salePriceUsd = body.salePriceUsd;
    if (typeof body.costUsd === "number") data.costUsd = body.costUsd;
    if (typeof body.extraCostUsd === "number") data.extraCostUsd = body.extraCostUsd;
    if (typeof body.status === "string") {
      data.status = body.status;
      if (body.status === "ARCHIVADO") data.archivedAt = new Date();
      if (body.status === "ACTIVO") data.archivedAt = null;
    }

    if (typeof body.stock === "number") {
      const nextStock = Math.max(0, Math.floor(body.stock));
      data.stock = nextStock;
      if (nextStock === 0) {
        data.status = "ARCHIVADO";
        data.archivedAt = new Date();
      } else if (existing.status === "ARCHIVADO" && nextStock > 0) {
        data.status = "ACTIVO";
        data.archivedAt = null;
      }
    }

    const updated = await prisma.product.update({
      where: { id },
      data,
    });

    if (typeof body.stock === "number" && body.stock !== existing.stock) {
      await prisma.inventoryMovement.create({
        data: {
          productId: id,
          type: "AJUSTE",
          quantityDelta: updated.stock - existing.stock,
          note: body.note || "Ajuste manual de inventario",
        },
      });
    }

    return NextResponse.json({ product: updated });
  } catch (error) {
    return NextResponse.json(
      { error: "Error actualizando la prenda", details: String(error) },
      { status: 400 }
    );
  }
}
