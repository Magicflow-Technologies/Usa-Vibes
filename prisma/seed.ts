import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

async function main() {
  await prisma.storeSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      storeName: "USA Vibes",
      tagline: "Curaduría de moda desde EE. UU. · Entrega inmediata en Ecuador",
      currency: "USD",
      stagnantDaysThreshold: 30,
      salesTaxRate: 0.07,
      shippingFlatRate: 5.0,
      whatsappNumber: "+593 99 842 1100",
    },
  });

  const existingCount = await prisma.product.count();
  if (existingCount > 0) {
    console.log(`La base de datos ya contiene ${existingCount} productos. Seed omitido.`);
    return;
  }

  const products = [
    {
      sku: "CHQ-M-AZU-261201",
      title: "Chaqueta Denim Selvedge",
      brand: "Levi's",
      category: "Chaquetas",
      size: "M",
      color: "Azul Índigo",
      material: "Denim",
      description:
        "Chaqueta clásica en denim selvedge estructurado con costuras en contraste. Pieza seleccionada en Miami, lista para envío en Ecuador.",
      originStore: "Nordstrom Rack Miami",
      costUsd: 34.0,
      extraCostUsd: 6.5,
      salePriceUsd: 89.0,
      stock: 3,
      initialStock: 5,
      status: "ACTIVO",
      originalImageUrl: "/products/chaqueta-denim-raw.jpg",
      enhancedImageUrl: "/products/chaqueta-denim.jpg",
      aiEnhanced: true,
      rawTranscript: "Chaqueta denim Levi's azul índigo talla M material denim costo 34 dólares venta 89 cantidad 5",
      createdAt: daysAgo(12),
      lastSoldAt: daysAgo(2),
    },
    {
      sku: "VST-S-CHA-261202",
      title: "Vestido Midi de Lino Champagne",
      brand: "Mango",
      category: "Vestidos",
      size: "S",
      color: "Champagne",
      material: "Lino",
      description:
        "Vestido midi minimalista en lino natural con lazo ajustable a la cintura. Caída fresca ideal para clima de costa y sierra.",
      originStore: "Saks Off 5th",
      costUsd: 29.0,
      extraCostUsd: 5.0,
      salePriceUsd: 76.0,
      stock: 2,
      initialStock: 3,
      status: "ACTIVO",
      originalImageUrl: "/products/vestido-lino.jpg",
      enhancedImageUrl: "/products/vestido-lino.jpg",
      aiEnhanced: true,
      rawTranscript: "Vestido midi lino champagne Mango talla S costo 29 venta 76 llevo 3 unidades",
      createdAt: daysAgo(8),
      lastSoldAt: daysAgo(1),
    },
    {
      sku: "ABR-M-NEG-261203",
      title: "Blazer Sastre Doble Botonadura",
      brand: "Zara",
      category: "Abrigos",
      size: "M",
      color: "Negro",
      material: "Lana",
      description:
        "Blazer negro estructurado con botones dorados mate y solapa fina. Corte entallado perfecto para oficina o noche.",
      originStore: "Zara Outlet Orlando",
      costUsd: 42.0,
      extraCostUsd: 7.0,
      salePriceUsd: 112.0,
      stock: 2,
      initialStock: 2,
      status: "ACTIVO",
      originalImageUrl: "/products/blazer-negro.jpg",
      enhancedImageUrl: null,
      aiEnhanced: false,
      rawTranscript: "Blazer negro Zara talla M mezcla lana costo 42 precio de venta 112 cantidad 2",
      createdAt: daysAgo(41), // Dispara alerta de Stock Estancado (>30 días)
      lastSoldAt: null,
    },
    {
      sku: "CRT-UNI-CON-261204",
      title: "Bolso Tote Cuero Italiano",
      brand: "Coach",
      category: "Carteras",
      size: "Única",
      color: "Coñac",
      material: "Cuero Italiano",
      description:
        "Bolso tote estructurado en cuero graneado color coñac con broche dorado minimalista y compartimento interior.",
      originStore: "Coach Outlet Sawgrass",
      costUsd: 78.0,
      extraCostUsd: 12.0,
      salePriceUsd: 185.0,
      stock: 1,
      initialStock: 2,
      status: "ACTIVO",
      originalImageUrl: "/products/bolso-cuero.jpg",
      enhancedImageUrl: "/products/bolso-cuero.jpg",
      aiEnhanced: true,
      rawTranscript: "Cartera bolso tote Coach cuero italiano coñac talla única costo 78 venta 185 son 2",
      createdAt: daysAgo(16),
      lastSoldAt: daysAgo(4),
    },
    {
      sku: "STR-L-BEI-261205",
      title: "Suéter Cachemira Punto Ribbed",
      brand: "Massimo Dutti",
      category: "Suéteres",
      size: "L",
      color: "Beige",
      material: "Cachemira",
      description:
        "Suéter cuello redondo en mezcla de cachemira ultrasuave color avena. Tejido ligero y abrigador.",
      originStore: "Marshalls Miami",
      costUsd: 36.0,
      extraCostUsd: 6.0,
      salePriceUsd: 94.0,
      stock: 2,
      initialStock: 2,
      status: "ACTIVO",
      originalImageUrl: "/products/sueter-cachemira.jpg",
      enhancedImageUrl: null,
      aiEnhanced: false,
      rawTranscript: "Suéter cachemira beige talla L Massimo Dutti costo 36 venta 94 cantidad 2",
      createdAt: daysAgo(37), // También dispara alerta de Stock Estancado (>30 días)
      lastSoldAt: null,
    },
    {
      sku: "CHQ-S-AZU-261190",
      title: "Chaqueta Denim Vintage Wash (Agotada)",
      brand: "Levi's",
      category: "Chaquetas",
      size: "S",
      color: "Azul Índigo",
      material: "Denim",
      description:
        "Edición agotada y archivada automáticamente al llegar a stock 0. Conserva historial completo de ventas sin generar falsos duplicados.",
      originStore: "Ross Miami",
      costUsd: 31.0,
      extraCostUsd: 5.5,
      salePriceUsd: 84.0,
      stock: 0,
      initialStock: 2,
      status: "ARCHIVADO",
      originalImageUrl: "/products/chaqueta-denim.jpg",
      enhancedImageUrl: "/products/chaqueta-denim.jpg",
      aiEnhanced: true,
      rawTranscript: "Chaqueta denim Levi's talla S azul índigo costo 31 venta 84 cantidad 2",
      createdAt: daysAgo(28),
      lastSoldAt: daysAgo(5),
      archivedAt: daysAgo(5),
    },
  ];

  const createdProducts = [];
  for (const p of products) {
    const prod = await prisma.product.create({
      data: {
        ...p,
        movements: {
          create: [
            {
              type: "INGRESO_US",
              quantityDelta: p.initialStock,
              note: `Compra registrada en ${p.originStore}`,
              createdAt: p.createdAt,
            },
          ],
        },
      },
    });
    createdProducts.push(prod);
  }

  const [denim, vestido, , bolso, , denimArchivada] = createdProducts;

  // Ventas históricas de demostración (E-commerce y POS Ecuador)
  await prisma.order.create({
    data: {
      orderNumber: "EC-2612-1001",
      channel: "ECOMMERCE",
      status: "ENTREGADO",
      paymentMethod: "PAYPHONE",
      customerName: "Camila Andrade",
      customerEmail: "camila.andrade@example.com",
      customerPhone: "+593 98 412 3301",
      shippingCity: "Quito",
      shippingAddress: "Av. República de El Salvador N34-120",
      subtotalUsd: 165.0,
      shippingUsd: 5.0,
      totalUsd: 170.0,
      totalCostUsd: 74.5,
      profitUsd: 90.5,
      createdAt: daysAgo(4),
      items: {
        create: [
          {
            productId: denim.id,
            skuSnapshot: denim.sku,
            titleSnapshot: denim.title,
            sizeSnapshot: denim.size,
            colorSnapshot: denim.color,
            quantity: 1,
            unitCostUsd: denim.costUsd + denim.extraCostUsd,
            unitPriceUsd: denim.salePriceUsd,
            lineTotalUsd: denim.salePriceUsd,
            lineProfitUsd: denim.salePriceUsd - (denim.costUsd + denim.extraCostUsd),
          },
          {
            productId: vestido.id,
            skuSnapshot: vestido.sku,
            titleSnapshot: vestido.title,
            sizeSnapshot: vestido.size,
            colorSnapshot: vestido.color,
            quantity: 1,
            unitCostUsd: vestido.costUsd + vestido.extraCostUsd,
            unitPriceUsd: vestido.salePriceUsd,
            lineTotalUsd: vestido.salePriceUsd,
            lineProfitUsd: vestido.salePriceUsd - (vestido.costUsd + vestido.extraCostUsd),
          },
        ],
      },
    },
  });

  await prisma.order.create({
    data: {
      orderNumber: "EC-2612-1002",
      channel: "POS_ECUADOR",
      status: "PAGADO",
      paymentMethod: "TRANSFERENCIA",
      customerName: "Valeria Mendoza",
      customerPhone: "+593 99 201 7742",
      shippingCity: "Guayaquil",
      subtotalUsd: 274.0,
      shippingUsd: 0,
      totalUsd: 274.0,
      totalCostUsd: 130.5,
      profitUsd: 143.5,
      notes: "Venta directa en showroom escaneando QR",
      createdAt: daysAgo(2),
      items: {
        create: [
          {
            productId: bolso.id,
            skuSnapshot: bolso.sku,
            titleSnapshot: bolso.title,
            sizeSnapshot: bolso.size,
            colorSnapshot: bolso.color,
            quantity: 1,
            unitCostUsd: bolso.costUsd + bolso.extraCostUsd,
            unitPriceUsd: bolso.salePriceUsd,
            lineTotalUsd: bolso.salePriceUsd,
            lineProfitUsd: bolso.salePriceUsd - (bolso.costUsd + bolso.extraCostUsd),
          },
          {
            productId: denim.id,
            skuSnapshot: denim.sku,
            titleSnapshot: denim.title,
            sizeSnapshot: denim.size,
            colorSnapshot: denim.color,
            quantity: 1,
            unitCostUsd: denim.costUsd + denim.extraCostUsd,
            unitPriceUsd: denim.salePriceUsd,
            lineTotalUsd: denim.salePriceUsd,
            lineProfitUsd: denim.salePriceUsd - (denim.costUsd + denim.extraCostUsd),
          },
        ],
      },
    },
  });

  await prisma.order.create({
    data: {
      orderNumber: "EC-2612-1000",
      channel: "ECOMMERCE",
      status: "ENTREGADO",
      paymentMethod: "TARJETA_ONLINE",
      customerName: "Sofía Paredes",
      customerEmail: "sofia.p@example.com",
      shippingCity: "Cuenca",
      subtotalUsd: 168.0,
      shippingUsd: 5.0,
      totalUsd: 173.0,
      totalCostUsd: 73.0,
      profitUsd: 95.0,
      createdAt: daysAgo(5),
      items: {
        create: [
          {
            productId: denimArchivada.id,
            skuSnapshot: denimArchivada.sku,
            titleSnapshot: denimArchivada.title,
            sizeSnapshot: denimArchivada.size,
            colorSnapshot: denimArchivada.color,
            quantity: 2,
            unitCostUsd: denimArchivada.costUsd + denimArchivada.extraCostUsd,
            unitPriceUsd: denimArchivada.salePriceUsd,
            lineTotalUsd: denimArchivada.salePriceUsd * 2,
            lineProfitUsd: (denimArchivada.salePriceUsd - (denimArchivada.costUsd + denimArchivada.extraCostUsd)) * 2,
          },
        ],
      },
    },
  });

  await prisma.inventoryMovement.createMany({
    data: [
      {
        productId: denimArchivada.id,
        type: "VENTA_WEB",
        quantityDelta: -2,
        note: "Pedido EC-2612-1000",
        createdAt: daysAgo(5),
      },
      {
        productId: denimArchivada.id,
        type: "ARCHIVADO_AUTO",
        quantityDelta: 0,
        note: "Stock llegó a 0 → Archivado automático conservando historial",
        createdAt: daysAgo(5),
      },
    ],
  });

  console.log("Seed completado: 6 prendas (5 activas, 2 estancadas, 1 archivada) y 3 ventas.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
