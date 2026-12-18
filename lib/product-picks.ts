type ProductRow = {
  id: string;
  code: string;
  name: string;
  unit: string;
  category?: string | null;
  supplier_id?: string | null;
  image_url?: string | null;
};
type LotRow = {
  product_id: string;
  quantity_remaining: number | string;
  lot_code?: string;
};

export type ProductPick = {
  key: string;
  product_id: string;
  label: string;
  name: string;
  code: string;
  unit: string;
  stock: number;
  category: string;
  supplierId: string | null;
  imageUrl: string | null;
  // Mã các lô còn hàng của sản phẩm — cột "Lô HSD" của Pancake. ponytail:
  // product_lots không có ngày hết hạn (0001), nên đây là danh sách lô chứ
  // chưa phải hạn sử dụng; thêm expires_at vào lô nếu xưởng cần quản HSD thật.
  lots: string[];
};

// Tổng tồn kho theo product_id — dùng ở ban-hang (chọn sản phẩm) và Tổng
// quan (thẻ tồn kho), tách riêng khỏi buildProductPicks() bên dưới vì hai chỗ
// đó không cần category/supplier/ảnh/lots, chỉ cần đúng con số tồn.
export function buildStockByProduct(lots: LotRow[]): Map<string, number> {
  const stockByProduct = new Map<string, number>();
  for (const l of lots) {
    stockByProduct.set(l.product_id, (stockByProduct.get(l.product_id) ?? 0) + Number(l.quantity_remaining));
  }
  return stockByProduct;
}

// ponytail: product_lots has no product_variant_id column (unlike
// material_lots after 0008), so stock is only ever tracked per product —
// mirrors the aggregation san-pham/page.tsx already does. One row per
// product; add variant granularity to product_lots if per-mẫu-mã counts
// become a real requirement.
export function buildProductPicks(products: ProductRow[], lots: LotRow[] = []): ProductPick[] {
  const stockByProduct = buildStockByProduct(lots);
  const lotsByProduct = new Map<string, string[]>();
  for (const l of lots) {
    if (l.lot_code && Number(l.quantity_remaining) > 0) {
      const arr = lotsByProduct.get(l.product_id) ?? [];
      arr.push(l.lot_code);
      lotsByProduct.set(l.product_id, arr);
    }
  }

  return products.map((p) => ({
    key: p.id,
    product_id: p.id,
    label: `${p.name} (${p.code})`,
    name: p.name,
    code: p.code,
    unit: p.unit,
    stock: stockByProduct.get(p.id) ?? 0,
    category: p.category ?? "",
    supplierId: p.supplier_id ?? null,
    imageUrl: p.image_url ?? null,
    lots: lotsByProduct.get(p.id) ?? [],
  }));
}

export type VariantRow = { attribute_values: unknown };

// "Hạt / 500g". Mẫu mã không có thuộc tính thì rỗng.
export function variantLabel(v: VariantRow): string {
  return Object.values((v.attribute_values ?? {}) as Record<string, string>).join(" / ");
}
