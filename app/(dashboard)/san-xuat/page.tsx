import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { num, vndate } from "@/lib/format";
import { ProductionOrderFormDialog } from "./ProductionOrderFormDialog";

export default async function Page() {
  const supabase = await createClient();
  const [ordersRes, products, productVariants, boms] = await Promise.all([
    supabase.from("production_orders").select("*, products(name, unit)").order("created_at", { ascending: false }),
    supabase.from("products").select("id, code, name, unit, processing_cost").order("name"),
    supabase.from("product_variants").select("id, product_id, code").order("code"),
    supabase.from("boms").select("product_id, qty_per_unit, materials(name, unit)"),
  ]);
  const orders = ordersRes.data;

  const variantsByProduct = new Map<string, { id: string; code: string }[]>();
  for (const v of productVariants.data ?? []) {
    const arr = variantsByProduct.get(v.product_id) ?? [];
    arr.push({ id: v.id, code: v.code });
    variantsByProduct.set(v.product_id, arr);
  }
  const productPicks = (products.data ?? []).flatMap((p: any) => {
    const vs = variantsByProduct.get(p.id) ?? [];
    const base = { product_id: p.id, name: p.name, code: p.code, unit: p.unit, processing_cost: p.processing_cost };
    if (vs.length === 0) return [{ key: p.id, variantCode: p.code, ...base }];
    return vs.map((v) => ({ key: v.id, variantCode: v.code, ...base }));
  });

  const bomsByProduct: Record<string, { material_name: string; unit: string; qty_per_unit: number }[]> = {};
  for (const b of boms.data ?? []) {
    const arr = bomsByProduct[b.product_id] ?? [];
    arr.push({ material_name: (b.materials as any)?.name ?? "—", unit: (b.materials as any)?.unit ?? "", qty_per_unit: Number(b.qty_per_unit) });
    bomsByProduct[b.product_id] = arr;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <ProductionOrderFormDialog productPicks={productPicks} bomsByProduct={bomsByProduct} />
      </div>
      <DataTable
        headers={["Mã lệnh", "Sản phẩm", "KH sản xuất", "Thực tế", "Trạng thái", "Ngày tạo"]}
        rows={(orders ?? []).map((o: any) => [
          <Link key="c" href={`/san-xuat/${o.id}`} className="font-medium text-primary hover:underline">
            {o.code}
          </Link>,
          o.products?.name ?? "—",
          `${num(o.planned_qty)} ${o.products?.unit ?? ""}`,
          o.actual_qty ? `${num(o.actual_qty)} ${o.products?.unit ?? ""}` : "—",
          <StatusBadge key="s" status={o.status} />,
          vndate(o.created_at),
        ])}
        empty="Chưa có lệnh sản xuất"
      />
    </div>
  );
}
