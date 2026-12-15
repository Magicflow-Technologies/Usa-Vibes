import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/auth";

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Acceso restringido: solo el rol Admin puede ver costos, márgenes y métricas financieras." },
      { status: 403 }
    );
  }
  const [settings, products, orders] = await Promise.all([
    prisma.storeSetting.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    }),
    prisma.product.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.order.findMany({
      include: { items: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const nowMs = Date.now();
  const dayMs = 1000 * 60 * 60 * 24;

  const activeProducts = products.filter((p) => p.status === "ACTIVO" && p.stock > 0);
  const inTransitProducts = products.filter((p) => p.status === "EN_TRANSITO");
  const archivedProducts = products.filter((p) => p.status === "ARCHIVADO" || p.stock === 0);

  const totalRevenueUsd = orders.reduce((acc, o) => acc + o.subtotalUsd, 0);
  const totalCostOfGoodsUsd = orders.reduce((acc, o) => acc + o.totalCostUsd, 0);
  const totalProfitUsd = orders.reduce((acc, o) => acc + o.profitUsd, 0);
  const avgMarginPct =
    totalRevenueUsd > 0 ? Number(((totalProfitUsd / totalRevenueUsd) * 100).toFixed(1)) : 0;

  const activeUnits = activeProducts.reduce((acc, p) => acc + p.stock, 0);
  const inventoryCostValueUsd = activeProducts.reduce(
    (acc, p) => acc + (p.costUsd + p.extraCostUsd) * p.stock,
    0
  );
  const inventoryRetailValueUsd = activeProducts.reduce(
    (acc, p) => acc + p.salePriceUsd * p.stock,
    0
  );

  // Rotación: unidades vendidas / unidades totales históricas
  const totalInitialUnits = products.reduce((acc, p) => acc + p.initialStock, 0);
  const totalSoldUnits = orders.reduce(
    (acc, o) => acc + o.items.reduce((s, i) => s + i.quantity, 0),
    0
  );
  const sellThroughRatePct =
    totalInitialUnits > 0 ? Number(((totalSoldUnits / totalInitialUnits) * 100).toFixed(1)) : 0;

  // Días promedio hasta la venta (en prendas que ya registran venta)
  const soldProducts = products.filter((p) => p.lastSoldAt);
  const avgDaysToSell =
    soldProducts.length > 0
      ? Number(
          (
            soldProducts.reduce((acc, p) => {
              const diff = Math.max(
                1,
                ((p.lastSoldAt?.getTime() ?? nowMs) - p.createdAt.getTime()) / dayMs
              );
              return acc + diff;
            }, 0) / soldProducts.length
          ).toFixed(1)
        )
      : 0;

  // Alertas de Stock Estancado (prendas activas que superan el umbral sin venderse completamente)
  const stagnantProducts = activeProducts
    .map((p) => {
      const refDate = p.lastSoldAt ?? p.createdAt;
      const daysSinceActivity = Math.floor((nowMs - refDate.getTime()) / dayMs);
      const suggestedDiscountPrice = Number((p.salePriceUsd * 0.85).toFixed(2));
      return {
        id: p.id,
        sku: p.sku,
        title: p.title,
        brand: p.brand,
        size: p.size,
        color: p.color,
        stock: p.stock,
        salePriceUsd: p.salePriceUsd,
        costUsd: p.costUsd + p.extraCostUsd,
        imageUrl: p.enhancedImageUrl || p.originalImageUrl,
        daysSinceActivity,
        suggestedDiscountPrice,
      };
    })
    .filter((p) => p.daysSinceActivity >= settings.stagnantDaysThreshold)
    .sort((a, b) => b.daysSinceActivity - a.daysSinceActivity);

  // Ventas por canal
  const byChannel = orders.reduce<Record<string, { orders: number; revenueUsd: number; profitUsd: number }>>(
    (acc, o) => {
      if (!acc[o.channel]) {
        acc[o.channel] = { orders: 0, revenueUsd: 0, profitUsd: 0 };
      }
      acc[o.channel].orders += 1;
      acc[o.channel].revenueUsd = Number((acc[o.channel].revenueUsd + o.subtotalUsd).toFixed(2));
      acc[o.channel].profitUsd = Number((acc[o.channel].profitUsd + o.profitUsd).toFixed(2));
      return acc;
    },
    {}
  );

  // Margen por categoría
  const byCategoryMap: Record<string, { revenueUsd: number; profitUsd: number; unitsSold: number }> = {};
  const prodById = new Map(products.map((p) => [p.id, p]));
  for (const o of orders) {
    for (const item of o.items) {
      const cat = prodById.get(item.productId)?.category ?? "Otros";
      if (!byCategoryMap[cat]) {
        byCategoryMap[cat] = { revenueUsd: 0, profitUsd: 0, unitsSold: 0 };
      }
      byCategoryMap[cat].revenueUsd += item.lineTotalUsd;
      byCategoryMap[cat].profitUsd += item.lineProfitUsd;
      byCategoryMap[cat].unitsSold += item.quantity;
    }
  }

  const byCategory = Object.entries(byCategoryMap).map(([category, stats]) => ({
    category,
    revenueUsd: Number(stats.revenueUsd.toFixed(2)),
    profitUsd: Number(stats.profitUsd.toFixed(2)),
    unitsSold: stats.unitsSold,
    marginPct:
      stats.revenueUsd > 0 ? Number(((stats.profitUsd / stats.revenueUsd) * 100).toFixed(1)) : 0,
  }));

  return NextResponse.json({
    settings,
    kpis: {
      totalRevenueUsd: Number(totalRevenueUsd.toFixed(2)),
      totalCostOfGoodsUsd: Number(totalCostOfGoodsUsd.toFixed(2)),
      totalProfitUsd: Number(totalProfitUsd.toFixed(2)),
      avgMarginPct,
      totalOrders: orders.length,
      totalSoldUnits,
      activeSkus: activeProducts.length,
      activeUnits,
      inTransitSkus: inTransitProducts.length,
      archivedSkus: archivedProducts.length,
      inventoryCostValueUsd: Number(inventoryCostValueUsd.toFixed(2)),
      inventoryRetailValueUsd: Number(inventoryRetailValueUsd.toFixed(2)),
      sellThroughRatePct,
      avgDaysToSell,
      stagnantCount: stagnantProducts.length,
    },
    stagnantProducts,
    byChannel,
    byCategory,
    recentOrders: orders.slice(0, 12),
    archivedHistory: archivedProducts.map((p) => ({
      id: p.id,
      sku: p.sku,
      title: p.title,
      brand: p.brand,
      size: p.size,
      color: p.color,
      initialStock: p.initialStock,
      costUsd: p.costUsd + p.extraCostUsd,
      salePriceUsd: p.salePriceUsd,
      archivedAt: p.archivedAt,
      imageUrl: p.enhancedImageUrl || p.originalImageUrl,
    })),
  });
}
