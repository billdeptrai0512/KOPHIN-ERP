type MaterialRow = { id: string; code: string; name: string; unit: string };
type VariantRow = { id: string; material_id: string; code: string };
type LotRow = { material_id: string; material_variant_id: string | null; quantity_remaining: number | string };

export type MaterialPick = {
  key: string;
  material_id: string;
  material_variant_id: string | null;
  label: string;
  code: string;
  unit: string;
  stock: number;
};

// Flattens materials + their mẫu mã (variants) into one pickable list, with
// optional live stock per item — shared by the nhập/xuất/kiểm NPL pickers.
export function buildMaterialPicks(materials: MaterialRow[], variants: VariantRow[], lots: LotRow[] = []): MaterialPick[] {
  const stockByKey = new Map<string, number>();
  for (const l of lots) {
    const key = `${l.material_id}:${l.material_variant_id ?? ""}`;
    stockByKey.set(key, (stockByKey.get(key) ?? 0) + Number(l.quantity_remaining));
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
    }));
  });
}
