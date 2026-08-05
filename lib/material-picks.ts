type MaterialRow = { id: string; code: string; name: string; unit: string; image_url?: string | null };
type VariantRow = { id: string; material_id: string; code: string; image_url?: string | null };
type LotRow = {
  material_id: string;
  material_variant_id: string | null;
  quantity_remaining: number | string;
  unit_cost?: number | string | null;
};

export type MaterialPick = {
  key: string;
  material_id: string;
  material_variant_id: string | null;
  label: string;
  code: string;
  unit: string;
  stock: number;
  cost: number;
  // Tách riêng tên/mã NPL (label đã gộp sẵn) cho các bảng cần hiển thị từng
  // cột — trang nào chỉ cần một dòng chữ thì vẫn dùng label như cũ.
  materialName: string;
  materialCode: string;
  imageUrl: string | null;
};

// Flattens materials + their mẫu mã (variants) into one pickable list, with
// optional live stock per item — shared by the nhập/xuất/kiểm NPL pickers.
export function buildMaterialPicks(materials: MaterialRow[], variants: VariantRow[], lots: LotRow[] = []): MaterialPick[] {
  // ponytail: "cost" lấy giá của lô cũ nhất còn hàng — đúng bằng lô mà xuất
  // kho FIFO sẽ trừ đầu tiên (xem xuat-npl/actions.ts). Xuất số lượng lớn ăn
  // sang nhiều lô thì giá thật là bình quân các lô đó, nên con số này chỉ
  // xấp xỉ; giá chốt vẫn được lưu vào material_issue_lines.unit_cost.
  // Yêu cầu: mảng lots truyền vào đã sắp theo received_at tăng dần.
  const stockByKey = new Map<string, number>();
  const costByKey = new Map<string, number>();
  for (const l of lots) {
    const key = `${l.material_id}:${l.material_variant_id ?? ""}`;
    const qty = Number(l.quantity_remaining);
    stockByKey.set(key, (stockByKey.get(key) ?? 0) + qty);
    if (qty > 0 && !costByKey.has(key)) costByKey.set(key, Number(l.unit_cost ?? 0));
  }

  const variantsByMaterial = new Map<string, VariantRow[]>();
  for (const v of variants) {
    const arr = variantsByMaterial.get(v.material_id) ?? [];
    arr.push(v);
    variantsByMaterial.set(v.material_id, arr);
  }

  return materials.flatMap((m): MaterialPick[] => {
    const vs = variantsByMaterial.get(m.id) ?? [];
    if (vs.length === 0) {
      return [
        {
          key: m.id,
          material_id: m.id,
          material_variant_id: null,
          label: `${m.name} (${m.code})`,
          code: m.code,
          unit: m.unit,
          stock: stockByKey.get(`${m.id}:`) ?? 0,
          cost: costByKey.get(`${m.id}:`) ?? 0,
          materialName: m.name,
          materialCode: m.code,
          imageUrl: m.image_url ?? null,
        },
      ];
    }
    return vs.map((v) => ({
      key: v.id,
      material_id: m.id,
      material_variant_id: v.id,
      label: `${m.name} - ${v.code}`,
      code: v.code,
      unit: m.unit,
      stock: stockByKey.get(`${m.id}:${v.id}`) ?? 0,
      cost: costByKey.get(`${m.id}:${v.id}`) ?? 0,
      materialName: m.name,
      materialCode: m.code,
      // Mẫu mã chưa có ảnh riêng thì mượn ảnh NPL, giống bảng Mẫu mã NPL.
      imageUrl: v.image_url ?? m.image_url ?? null,
    }));
  });
}
