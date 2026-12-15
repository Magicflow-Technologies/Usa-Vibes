import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateQrDataUrl, generateSku } from "@/lib/sku";
import { findSimilarActiveProducts } from "@/lib/dedup";
import { getServerSession } from "@/lib/auth";
import { z } from "zod";

const createProductSchema = z.object({
  action: z.enum(["CREATE_NEW", "MERGE_STOCK"]).default("CREATE_NEW"),
  targetProductId: z.string().optional(),
  title: z.string().min(2),
  brand: z.string().default("Selección USA"),
  category: z.string().default("Ropa"),
  size: z.string().min(1),
  color: z.string().min(1),
  material: z.string().min(1),
  description: z.string().optional(),
  originStore: z.string().optional(),
  costUsd: z.number().positive(),
  extraCostUsd: z.number().min(0).default(0),
  salePriceUsd: z.number().positive(),
  quantity: z.number().int().min(1),
  status: z.enum(["ACTIVO", "EN_TRANSITO"]).default("ACTIVO"),
  originalImageUrl: z.string().min(1),
  rawTranscript: z.string().optional(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const category = searchParams.get("category");
  const search = searchParams.get("search")?.trim();
  const publicOnly = searchParams.get("publicOnly") === "true";

  const where: Record<string, unknown> = {};

  if (publicOnly) {
    where.status = "ACTIVO";
    where.stock = { gt: 0 };
  } else if (status && status !== "ALL") {
    where.status = status;
  }

  if (category && category !== "Todas") {
    where.category = category;
  }

  const products = await prisma.product.findMany({
    where,
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  const session = await getServerSession();
  const canSeeCosts = session?.role === "ADMIN" && !publicOnly;

  const filtered = (
    search
      ? products.filter((p) => {
          const hay = `${p.sku} ${p.title} ${p.brand} ${p.color} ${p.size} ${p.material} ${p.category}`.toLowerCase();
          return hay.includes(search.toLowerCase());
        })
      : products
  ).map((p) => (canSeeCosts ? p : { ...p, costUsd: 0, extraCostUsd: 0 }));

  return NextResponse.json({ products: filtered });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Rama A del diagrama: Alerta de duplicado -> Sumar stock al producto existente
    if (body.action === "MERGE_STOCK" && body.targetProductId) {
      const qtyToAdd = Math.max(1, Number(body.quantity) || 1);
      const existing = await prisma.product.findUnique({
        where: { id: body.targetProductId },
      });

      if (!existing) {
        return NextResponse.json({ error: "Producto existente no encontrado" }, { status: 404 });
      }

      const updated = await prisma.product.update({
        where: { id: existing.id },
        data: {
          stock: { increment: qtyToAdd },
          initialStock: { increment: qtyToAdd },
          status: existing.status === "ARCHIVADO" ? "ACTIVO" : existing.status,
          archivedAt: null,
          movements: {
            create: {
              type: "SUMA_DUPLICADO",
              quantityDelta: qtyToAdd,
              note: `Stock sumado (+${qtyToAdd}) tras alerta anti-duplicados en captura EE. UU.`,
            },
          },
        },
      });

      const qrDataUrl = await generateQrDataUrl(updated.sku);
      return NextResponse.json({
        mode: "MERGED",
        product: updated,
        qrDataUrl,
      });
    }

    // Rama B del diagrama: Registrar artículo nuevo y generar SKU/QR
    const parsed = createProductSchema.parse(body);

    // Chequeo opcional si el cliente pidió verificación previa
    if (body.checkDuplicatesBeforeCreate) {
      const activeProducts = await prisma.product.findMany({
        where: { stock: { gt: 0 }, status: { not: "ARCHIVADO" } },
      });
      const duplicates = findSimilarActiveProducts(parsed, activeProducts);
      if (duplicates.length > 0) {
        return NextResponse.json(
          { requiresDecision: true, duplicates },
          { status: 409 }
        );
      }
    }

    const totalCount = await prisma.product.count();
    let sku = generateSku({
      category: parsed.category,
      size: parsed.size,
      color: parsed.color,
      sequence: totalCount + 1,
    });

    // Garantizar unicidad absoluta de SKU
    const collision = await prisma.product.findUnique({ where: { sku } });
    if (collision) {
      sku = generateSku({
        category: parsed.category,
        size: parsed.size,
        color: parsed.color,
      });
    }

    const created = await prisma.product.create({
      data: {
        sku,
        title: parsed.title,
        brand: parsed.brand,
        category: parsed.category,
        size: parsed.size,
        color: parsed.color,
        material: parsed.material,
        description: parsed.description ?? null,
        originStore: parsed.originStore ?? "Outlet EE. UU.",
        costUsd: parsed.costUsd,
        extraCostUsd: parsed.extraCostUsd,
        salePriceUsd: parsed.salePriceUsd,
        stock: parsed.quantity,
        initialStock: parsed.quantity,
        status: parsed.status,
        originalImageUrl: parsed.originalImageUrl,
        rawTranscript: parsed.rawTranscript ?? null,
        movements: {
          create: {
            type: "INGRESO_US",
            quantityDelta: parsed.quantity,
            note: `Nuevo SKU ${sku} registrado en EE. UU. (${parsed.originStore ?? "Outlet"})`,
          },
        },
      },
    });

    const qrDataUrl = await generateQrDataUrl(created.sku);
    return NextResponse.json(
      {
        mode: "CREATED",
        product: created,
        qrDataUrl,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/products]", error);
    return NextResponse.json(
      { error: "No se pudo registrar el producto", details: String(error) },
      { status: 400 }
    );
  }
}
