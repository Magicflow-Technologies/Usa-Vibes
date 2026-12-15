import type { DuplicateCandidate } from "./types";

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenJaccard(a: string, b: string): number {
  const setA = new Set(normalize(a).split(" ").filter((w) => w.length > 2));
  const setB = new Set(normalize(b).split(" ").filter((w) => w.length > 2));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  return intersection / union;
}

export interface DedupInput {
  title: string;
  brand?: string;
  category?: string;
  size: string;
  color: string;
  material: string;
}

export interface ActiveProductRow {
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
}

/**
 * Filtro Anti-Duplicados (Paso 2 del diagrama):
 * Evalúa similitud ÚNICAMENTE sobre productos con stock activo (> 0) y no archivados.
 */
export function findSimilarActiveProducts(
  incoming: DedupInput,
  activeProducts: ActiveProductRow[],
  threshold = 0.55
): DuplicateCandidate[] {
  const candidates: DuplicateCandidate[] = [];

  const inSize = normalize(incoming.size);
  const inColor = normalize(incoming.color);
  const inMaterial = normalize(incoming.material);
  const inCategory = normalize(incoming.category ?? "");
  const inBrand = normalize(incoming.brand ?? "");
  const inFullText = `${incoming.title} ${incoming.brand ?? ""} ${incoming.category ?? ""}`;

  for (const prod of activeProducts) {
    if (prod.stock <= 0) continue;

    let score = 0;
    const reasons: string[] = [];

    // 1. Talla exacta (+0.25)
    if (inSize && normalize(prod.size) === inSize) {
      score += 0.25;
      reasons.push(`Misma talla (${prod.size})`);
    }

    // 2. Color igual o contenido (+0.25)
    const pColor = normalize(prod.color);
    if (inColor && pColor && (pColor === inColor || pColor.includes(inColor) || inColor.includes(pColor))) {
      score += 0.25;
      reasons.push(`Color similar (${prod.color})`);
    }

    // 3. Material similar (+0.15)
    const pMat = normalize(prod.material);
    if (inMaterial && pMat && (pMat === inMaterial || pMat.includes(inMaterial) || inMaterial.includes(pMat))) {
      score += 0.15;
      reasons.push(`Material (${prod.material})`);
    }

    // 4. Categoría o marca (+0.15)
    if (inCategory && normalize(prod.category) === inCategory) {
      score += 0.1;
      reasons.push(`Categoría (${prod.category})`);
    }
    if (inBrand && inBrand !== "seleccion usa" && normalize(prod.brand) === inBrand) {
      score += 0.08;
      reasons.push(`Marca (${prod.brand})`);
    }

    // 5. Similitud léxica de título/descripción (+0.30 máx)
    const prodFullText = `${prod.title} ${prod.brand} ${prod.category}`;
    const lexical = tokenJaccard(inFullText, prodFullText);
    if (lexical > 0.2) {
      score += Math.min(0.3, lexical * 0.4);
      reasons.push(`Nombre similar (${Math.round(lexical * 100)}%)`);
    }

    const cappedScore = Math.min(0.99, Number(score.toFixed(2)));
    if (cappedScore >= threshold) {
      candidates.push({
        ...prod,
        similarityScore: cappedScore,
        matchReasons: reasons,
      });
    }
  }

  return candidates.sort((a, b) => b.similarityScore - a.similarityScore).slice(0, 5);
}
