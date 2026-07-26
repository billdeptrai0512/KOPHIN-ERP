type ProductRow = { id: string; code: string; name: string; unit: string };
type LotRow = { product_id: string; quantity_remaining: number | string };

export type ProductPick = { key: string; product_id: string; label: string; code: string; unit: string; stock: number };

// ponytail: product_lots has no product_variant_id column (unlike
// material_lots after 0008), so stock is only ever tracked per product —
// mirrors the aggregation san-pham/page.tsx already does. One row per
// product; add variant granularity to product_lots if per-mẫu-mã counts
// become a real requirement.
export function buildProductPicks(products: ProductRow[], lots: LotRow[] = []): ProductPick[] {
  const stockByProduct = new Map<string, number>();
  for (const l of lots) {
    stockByProduct.set(l.product_id, (stockByProduct.get(l.product_id) ?? 0) + Number(l.quantity_remaining));
  }

  return products.map((p) => ({
    key: p.id,
    product_id: p.id,
    label: `${p.name} (${p.code})`,
    code: p.code,
    unit: p.unit,
    stock: stockByProduct.get(p.id) ?? 0,
  }));
}
