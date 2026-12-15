export type ProductStatus = "ACTIVO" | "EN_TRANSITO" | "ARCHIVADO";

export type MovementType =
  | "INGRESO_US"
  | "SUMA_DUPLICADO"
  | "VENTA_WEB"
  | "VENTA_POS"
  | "AJUSTE"
  | "ARCHIVADO_AUTO";

export interface ExtractedGarment {
  title: string;
  brand: string;
  category: string;
  size: string;
  color: string;
  material: string;
  description: string;
  originStore: string;
  costUsd: number;
  salePriceUsd: number;
  quantity: number;
  transcript: string;
  aiEngine: "groq" | "gemini" | "local-parser";
}

export interface DuplicateCandidate {
  id: string;
  sku: string;
  title: string;
  brand: string;
  category: string;
  size: string;
  color: string;
  material: string;
  stock: number;
  costUsd: number;
  salePriceUsd: number;
  originalImageUrl: string;
  enhancedImageUrl: string | null;
  similarityScore: number;
  matchReasons: string[];
}

export interface ProductDTO {
  id: string;
  sku: string;
  title: string;
  brand: string;
  category: string;
  size: string;
  color: string;
  material: string;
  description: string | null;
  originStore: string | null;
  costUsd: number;
  extraCostUsd: number;
  salePriceUsd: number;
  stock: number;
  initialStock: number;
  status: ProductStatus;
  originalImageUrl: string;
  enhancedImageUrl: string | null;
  aiEnhanced: boolean;
  rawTranscript: string | null;
  createdAt: string;
  updatedAt: string;
  lastSoldAt: string | null;
  archivedAt: string | null;
}

export interface CartItem {
  productId: string;
  sku: string;
  title: string;
  brand: string;
  size: string;
  color: string;
  priceUsd: number;
  imageUrl: string;
  quantity: number;
  maxStock: number;
}
