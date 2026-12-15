import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/auth";
import AdminDashboardClient from "@/components/admin/AdminDashboardClient";
import type { ProductDTO, ProductStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [session, settings, rows] = await Promise.all([
    getServerSession(),
    prisma.storeSetting.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    }),
    prisma.product.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    }),
  ]);

  const canSeeCosts = session?.role === "ADMIN";

  const initialProducts: ProductDTO[] = rows.map((p) => ({
    ...p,
    costUsd: canSeeCosts ? p.costUsd : 0,
    extraCostUsd: canSeeCosts ? p.extraCostUsd : 0,
    status: p.status as ProductStatus,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    lastSoldAt: p.lastSoldAt ? p.lastSoldAt.toISOString() : null,
    archivedAt: p.archivedAt ? p.archivedAt.toISOString() : null,
  }));

  return (
    <AdminDashboardClient
      initialProducts={initialProducts}
      initialStoreName={settings.storeName}
      initialUser={session}
    />
  );
}
