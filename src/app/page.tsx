import { prisma } from "@/lib/prisma";
import StorefrontClient from "@/components/StorefrontClient";
import type { ProductDTO, ProductStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, rows] = await Promise.all([
    prisma.storeSetting.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    }),
    prisma.product.findMany({
      where: {
        status: "ACTIVO",
        stock: { gt: 0 },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  // La tienda pública nunca expone costos de compra
  const initialProducts: ProductDTO[] = rows.map((p) => ({
    ...p,
    costUsd: 0,
    extraCostUsd: 0,
    status: p.status as ProductStatus,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    lastSoldAt: p.lastSoldAt ? p.lastSoldAt.toISOString() : null,
    archivedAt: p.archivedAt ? p.archivedAt.toISOString() : null,
  }));

  return (
    <StorefrontClient
      initialProducts={initialProducts}
      settings={{
        storeName: settings.storeName,
        tagline: settings.tagline,
        currency: settings.currency,
        shippingFlatRate: settings.shippingFlatRate,
        whatsappNumber: settings.whatsappNumber,
      }}
    />
  );
}
