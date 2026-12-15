import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const saleSchema = z.object({
  channel: z.enum(["ECOMMERCE", "POS_ECUADOR", "WHATSAPP"]).default("ECOMMERCE"),
  paymentMethod: z.enum(["PAYPHONE", "TARJETA_ONLINE", "TRANSFERENCIA", "EFECTIVO"]).default("PAYPHONE"),
  customerName: z.string().min(2),
  customerEmail: z.string().optional(),
  customerPhone: z.string().optional(),
  shippingCity: z.string().optional(),
  shippingAddress: z.string().optional(),
  shippingUsd: z.number().min(0).default(0),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1),
      })
    )
    .min(1),
});

export async function GET() {
  const orders = await prisma.order.findMany({
    include: { items: true },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  return NextResponse.json({ orders });
}

/**
 * Paso 5 del diagrama: Venta y descuento de stock en tiempo real.
 * Si el stock de una prenda llega a 0 -> Se archiva automáticamente (ARCHIVADO)
 * conservando todo el historial para métricas y sin generar falsos duplicados.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = saleSchema.parse(body);

    const result = await prisma.$transaction(async (tx) => {
      const archivedProducts: Array<{ id: string; sku: string; title: string }> = [];
      let subtotalUsd = 0;
      let totalCostUsd = 0;

      const orderItemsData: Array<{
        productId: string;
        skuSnapshot: string;
        titleSnapshot: string;
        sizeSnapshot: string;
        colorSnapshot: string;
        quantity: number;
        unitCostUsd: number;
        unitPriceUsd: number;
        lineTotalUsd: number;
        lineProfitUsd: number;
      }> = [];

      for (const reqItem of parsed.items) {
        const product = await tx.product.findUnique({
          where: { id: reqItem.productId },
        });

        if (!product) {
          throw new Error(`Prenda no encontrada (${reqItem.productId})`);
        }
        if (product.status === "ARCHIVADO" || product.stock < reqItem.quantity) {
          throw new Error(
            `Stock insuficiente para "${product.title}" (disponible: ${product.stock})`
          );
        }

        const nextStock = product.stock - reqItem.quantity;
        const shouldArchive = nextStock === 0;
        const unitCost = product.costUsd + product.extraCostUsd;
        const lineTotal = product.salePriceUsd * reqItem.quantity;
        const lineCost = unitCost * reqItem.quantity;
        const lineProfit = lineTotal - lineCost;

        subtotalUsd += lineTotal;
        totalCostUsd += lineCost;

        orderItemsData.push({
          productId: product.id,
          skuSnapshot: product.sku,
          titleSnapshot: product.title,
          sizeSnapshot: product.size,
          colorSnapshot: product.color,
          quantity: reqItem.quantity,
          unitCostUsd: Number(unitCost.toFixed(2)),
          unitPriceUsd: product.salePriceUsd,
          lineTotalUsd: Number(lineTotal.toFixed(2)),
          lineProfitUsd: Number(lineProfit.toFixed(2)),
        });

        await tx.product.update({
          where: { id: product.id },
          data: {
            stock: nextStock,
            lastSoldAt: new Date(),
            ...(shouldArchive
              ? {
                  status: "ARCHIVADO",
                  archivedAt: new Date(),
                }
              : {}),
          },
        });

        await tx.inventoryMovement.create({
          data: {
            productId: product.id,
            type: parsed.channel === "ECOMMERCE" ? "VENTA_WEB" : "VENTA_POS",
            quantityDelta: -reqItem.quantity,
            note: `Venta ${parsed.channel} (${parsed.paymentMethod}) — Cliente: ${parsed.customerName}`,
          },
        });

        if (shouldArchive) {
          archivedProducts.push({
            id: product.id,
            sku: product.sku,
            title: product.title,
          });
          await tx.inventoryMovement.create({
            data: {
              productId: product.id,
              type: "ARCHIVADO_AUTO",
              quantityDelta: 0,
              note: "Stock = 0 → Prenda archivada automáticamente (conserva historial para métricas)",
            },
          });
        }
      }

      const orderCount = await tx.order.count();
      const now = new Date();
      const ym = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
      const orderNumber = `EC-${ym}-${String(1001 + orderCount).padStart(4, "0")}`;

      const profitUsd = subtotalUsd - totalCostUsd;
      const totalUsd = subtotalUsd + parsed.shippingUsd;

      const order = await tx.order.create({
        data: {
          orderNumber,
          channel: parsed.channel,
          status:
            parsed.paymentMethod === "TRANSFERENCIA" && parsed.channel === "ECOMMERCE"
              ? "PENDIENTE_TRANSFERENCIA"
              : "PAGADO",
          paymentMethod: parsed.paymentMethod,
          customerName: parsed.customerName,
          customerEmail: parsed.customerEmail,
          customerPhone: parsed.customerPhone,
          shippingCity: parsed.shippingCity,
          shippingAddress: parsed.shippingAddress,
          subtotalUsd: Number(subtotalUsd.toFixed(2)),
          shippingUsd: Number(parsed.shippingUsd.toFixed(2)),
          totalUsd: Number(totalUsd.toFixed(2)),
          totalCostUsd: Number(totalCostUsd.toFixed(2)),
          profitUsd: Number(profitUsd.toFixed(2)),
          notes: parsed.notes,
          items: {
            create: orderItemsData,
          },
        },
        include: { items: true },
      });

      return { order, archivedProducts };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error registrando la venta";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
