import { Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { num, vnd } from "@/lib/format";
import { ExportButton } from "@/components/dashboard/ExportButton";
import { DocDetailDialog } from "@/components/dashboard/DocDetailDialog";
import { deleteBomForProduct } from "./actions";
import { BomFormDialog } from "./BomFormDialog";

const BOM_LINE_HEADERS = ["Mã NPL", "Nguyên phụ liệu", "Đơn vị", "Định mức / SP", "Giá vốn NPL", "Thành tiền"];

// Cột cuối là nút xoá, không có tiêu đề — nên bản xuất cắt bớt cột đó.
const BOM_HEADERS = ["Mã sản phẩm", "Tên sản phẩm", "Mã mẫu mã", "Giá vốn", "Số NPL", "Tổng số lượng NPL", ""];

export default async function Page() {
  const supabase = await createClient();

  const [materials, materialVariants, products, productVariants, boms, lots] = await Promise.all([
    supabase.from("materials").select("id, code, name, unit").order("code"),
    supabase.from("material_variants").select("id, material_id, code"),
    supabase.from("products").select("id, code, name, unit").order("name"),
    supabase.from("product_variants").select("id, product_id, code").order("code"),
    supabase.from("boms").select("id, product_id, material_id, qty_per_unit").order("id"),
    supabase
      .from("material_lots")
      .select("material_id, quantity_remaining, unit_cost")
      .order("received_at", { ascending: true }),
  ]);

  const materialVariantsByMaterial = new Map<string, { id: string; code: string }[]>();
  for (const v of materialVariants.data ?? []) {
    const arr = materialVariantsByMaterial.get(v.material_id) ?? [];
    arr.push({ id: v.id, code: v.code });
    materialVariantsByMaterial.set(v.material_id, arr);
  }
  const materialPicks = (materials.data ?? []).flatMap((m: any) => {
    const vs = materialVariantsByMaterial.get(m.id) ?? [];
    if (vs.length === 0) return [{ key: m.id, material_id: m.id, label: `${m.name} (${m.code})`, unit: m.unit }];
    return vs.map((v) => ({ key: v.id, material_id: m.id, label: `${m.name} - ${v.code}`, unit: m.unit }));
  });

  const productVariantsByProduct = new Map<string, { id: string; code: string }[]>();
  for (const v of productVariants.data ?? []) {
    const arr = productVariantsByProduct.get(v.product_id) ?? [];
    arr.push({ id: v.id, code: v.code });
    productVariantsByProduct.set(v.product_id, arr);
  }
  const productPicks = {
    base: (products.data ?? []).map((p: any) => ({ key: p.id, product_id: p.id, label: `${p.name} (${p.code})`, variantCode: p.code })),
    variant: (products.data ?? []).flatMap((p: any) => {
      const vs = productVariantsByProduct.get(p.id) ?? [];
      if (vs.length === 0) return [{ key: p.id, product_id: p.id, label: `${p.name} (${p.code})`, variantCode: p.code }];
      return vs.map((v) => ({ key: v.id, product_id: p.id, label: `${p.name} - ${v.code}`, variantCode: v.code }));
    }),
  };

  // Giá vốn NPL = giá của lô cũ nhất còn hàng, cùng cơ sở với "Giá" ở phiếu
  // xuất NPL (lots đã sắp theo received_at).
  // NPL đã dùng hết sạch thì không còn lô nào để lấy giá — rơi về giá lô nhập
  // gần nhất, không thì Giá vốn tụt về 0 ₫ đúng lúc cần nhìn nhất.
  const costByMaterial = new Map<string, number>();
  const lastCostByMaterial = new Map<string, number>();
  for (const l of lots.data ?? []) {
    lastCostByMaterial.set(l.material_id, Number(l.unit_cost ?? 0));
    if (Number(l.quantity_remaining) > 0 && !costByMaterial.has(l.material_id)) {
      costByMaterial.set(l.material_id, Number(l.unit_cost ?? 0));
    }
  }
  const materialCost = (id: string) => costByMaterial.get(id) ?? lastCostByMaterial.get(id) ?? 0;

  const materialById = new Map((materials.data ?? []).map((m: any) => [m.id, m]));

  const bomsByProduct = new Map<string, any[]>();
  for (const b of boms.data ?? []) {
    const arr = bomsByProduct.get(b.product_id) ?? [];
    arr.push(b);
    bomsByProduct.set(b.product_id, arr);
  }

  // ponytail: 1 dòng / mẫu mã sản phẩm như Pancake, nhưng định mức vẫn lưu ở
  // mức sản phẩm nên mọi mẫu mã của cùng sản phẩm dùng chung số lượng — xem
  // ghi chú "Đồng bộ định mức cho tất cả mẫu mã" trong actions.ts. Muốn mỗi
  // mẫu mã một định mức riêng thì phải thêm boms.product_variant_id.
  const rows = (products.data ?? []).flatMap((p: any) => {
    const lines = bomsByProduct.get(p.id) ?? [];
    if (!lines.length) return [];
    const totalQty = lines.reduce((s: number, b: any) => s + Number(b.qty_per_unit), 0);
    const cost = lines.reduce(
      (s: number, b: any) => s + Number(b.qty_per_unit) * materialCost(b.material_id),
      0
    );
    const vs = productVariantsByProduct.get(p.id) ?? [];
    const codes = vs.length ? vs.map((v) => v.code) : ["1"];
    return codes.map((code) => ({ product: p, variantCode: code, lines, totalQty, cost }));
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        <ExportButton
          filename="dinh-muc-npl"
          headers={BOM_HEADERS.slice(0, -1)}
          rows={rows.map((r) => [r.product.code, r.product.name, r.variantCode, r.cost, r.lines.length, r.totalQty])}
        />
        <BomFormDialog productPicks={productPicks} materialPicks={materialPicks} />
      </div>

      <DataTable
        headers={BOM_HEADERS}
        rowWrapper={(row, i) => {
          const r = rows[i];
          return (
            <DocDetailDialog
              key={`${r.product.id}-${r.variantCode}`}
              title="Định mức nguyên phụ liệu"
              code={`${r.product.code} / ${r.variantCode}`}
              info={[
                ["Sản phẩm:", r.product.name],
                ["Mã sản phẩm:", r.product.code],
                ["Mã mẫu mã:", r.variantCode],
                ["Đơn vị:", r.product.unit],
                ["Số NPL:", num(r.lines.length)],
                ["Tổng số lượng NPL:", num(r.totalQty)],
                ["Giá vốn / SP:", vnd(r.cost)],
              ]}
              headers={BOM_LINE_HEADERS}
              alignRight={[3, 4, 5]}
              rows={r.lines.map((b: any) => {
                const m: any = materialById.get(b.material_id);
                const cost = materialCost(b.material_id);
                return [
                  <span key="c" className="font-medium text-primary">
                    {m?.code ?? "—"}
                  </span>,
                  m?.name ?? "—",
                  <span key="u" className="text-muted-foreground">
                    {m?.unit ?? "—"}
                  </span>,
                  num(b.qty_per_unit),
                  vnd(cost),
                  <span key="t" className="font-medium">
                    {vnd(Number(b.qty_per_unit) * cost)}
                  </span>,
                ];
              })}
              summary={
                <>
                  <span className="text-muted-foreground">Số NPL: {num(r.lines.length)}</span>
                  <span className="font-medium">Giá vốn / SP: {vnd(r.cost)}</span>
                </>
              }
            >
              {row}
            </DocDetailDialog>
          );
        }}
        rows={rows.map((r) => [
          <span key="c" className="font-medium text-secondary">
            {r.product.code}
          </span>,
          r.product.name,
          <span key="v" className="font-medium text-primary">
            {r.variantCode}
          </span>,
          vnd(r.cost),
          num(r.lines.length),
          num(r.totalQty),
          // Cả dòng bấm được để mở modal chi tiết — chặn click nổi lên <tr>,
          // không thì bấm Xoá là vừa xoá vừa mở modal.
          <span key="d" onClick={(e) => e.stopPropagation()}>
            <form action={deleteBomForProduct}>
              <input type="hidden" name="product_id" value={r.product.id} />
              <button className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive">
                <Trash2 className="size-4" />
              </button>
            </form>
          </span>,
        ])}
        empty="Chưa có định mức"
      />
    </div>
  );
}
