import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/auth";
import { z } from "zod";

const updateSchema = z.object({
  storeName: z.string().min(2).max(60).optional(),
  tagline: z.string().max(160).optional(),
  stagnantDaysThreshold: z.number().int().min(1).max(365).optional(),
  salesTaxRate: z.number().min(0).max(0.3).optional(),
  shippingFlatRate: z.number().min(0).max(100).optional(),
  whatsappNumber: z.string().max(30).optional(),
});

export async function GET() {
  const settings = await prisma.storeSetting.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });
  return NextResponse.json(settings);
}

export async function PATCH(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Solo el rol Admin puede modificar la configuración de la tienda." },
      { status: 403 }
    );
  }
  try {
    const body = await request.json();
    const parsed = updateSchema.parse(body);
    const updated = await prisma.storeSetting.upsert({
      where: { id: "default" },
      update: parsed,
      create: { id: "default", ...parsed },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: "Datos de configuración inválidos", details: String(error) },
      { status: 400 }
    );
  }
}
