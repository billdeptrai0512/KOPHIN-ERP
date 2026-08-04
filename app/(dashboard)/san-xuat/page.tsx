import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { DataTable } from "@/components/dashboard/DataTable";
import { Badge } from "@/components/ui/badge";
import { num, vntime } from "@/lib/format";
import { ProductionOrderFormDialog } from "./ProductionOrderFormDialog";

const STATUS_LABEL: Record<string, string> = {
  draft: "Mới",
  in_progress: "Đang sản xuất",
  partial: "Sản xuất một phần",
  completed: "Hoàn thành",
  cancelled: "Hủy",
};

// key rỗng = tab "Tất cả"
const TABS = [
  { key: "", label: "Tất cả" },
  { key: "draft", label: "Mới" },
  { key: "in_progress", label: "Đang sản xuất" },
  { key: "partial", label: "Sản xuất một phần" },
  { key: "completed", label: "Hoàn thành" },
  { key: "cancelled", label: "Hủy" },
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status = "" } = await searchParams;
  const supabase = await createClient();
  const [ordersRes, products, productVariants, boms] = await Promise.all([
    supabase
      .from("production_orders")
      .select("*, products(code, name, unit), product_variants(code)")
      .order("created_at", { ascending: false }),
    supabase.from("products").select("id, code, name, unit, processing_cost").order("name"),
    supabase.from("product_variants").select("id, product_id, code").order("code"),
    supabase.from("boms").select("product_id, qty_per_unit, materials(name, unit)"),
  ]);

  const variantsByProduct = new Map<string, { id: string; code: string }[]>();
  for (const v of productVariants.data ?? []) {
    const arr = variantsByProduct.get(v.product_id) ?? [];
    arr.push({ id: v.id, code: v.code });
    variantsByProduct.set(v.product_id, arr);
  }
  type ProductPick = {
    key: string;
    product_id: string;
    product_variant_id: string | null;
    name: string;
    code: string;
    variantCode: string;
    unit: string;
    processing_cost: number | null;
  };
  const productPicks = (products.data ?? []).flatMap((p: any): ProductPick[] => {
    const vs = variantsByProduct.get(p.id) ?? [];
    const base = { product_id: p.id, name: p.name, code: p.code, unit: p.unit, processing_cost: p.processing_cost };
    if (vs.length === 0) return [{ key: p.id, product_variant_id: null, variantCode: p.code, ...base }];
    return vs.map((v) => ({ key: v.id, product_variant_id: v.id, variantCode: v.code, ...base }));
  });

  const bomsByProduct: Record<string, { material_name: string; unit: string; qty_per_unit: number }[]> = {};
  for (const b of boms.data ?? []) {
    const arr = bomsByProduct[b.product_id] ?? [];
    arr.push({ material_name: (b.materials as any)?.name ?? "—", unit: (b.materials as any)?.unit ?? "", qty_per_unit: Number(b.qty_per_unit) });
    bomsByProduct[b.product_id] = arr;
  }

  // Lọc trong bộ nhớ: cần đếm cả 6 tab nên dù sao cũng phải tải hết lệnh.
  const allOrders = ordersRes.data ?? [];
  const countByStatus = (s: string) =>
    s === "" ? allOrders.length : allOrders.filter((o: any) => o.status === s).length;
  const orders = status === "" ? allOrders : allOrders.filter((o: any) => o.status === status);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <ProductionOrderFormDialog productPicks={productPicks} bomsByProduct={bomsByProduct} />
      </div>

      <div className="flex gap-1 overflow-x-auto whitespace-nowrap">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key ? `/san-xuat?status=${t.key}` : "/san-xuat"}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              status === t.key ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label}
            <span className="rounded bg-muted-foreground/15 px-1.5 text-xs">{countByStatus(t.key)}</span>
          </Link>
        ))}
      </div>

      {/* ponytail: bỏ 2 cột "Trạng thái thanh toán" và "Thẻ" của Pancake —
          lệnh sản xuất không nối vào thanh toán, và chưa có bảng thẻ nào. */}
      <DataTable
        headers={[
          "Mã lệnh",
          "Sản phẩm",
          "Mẫu mã",
          "Kho hàng",
          "Người tạo",
          "Đã sản xuất",
          "Ghi chú sản xuất",
          "Thời gian tạo",
          "Trạng thái",
        ]}
        rows={orders.map((o: any) => [
          <Link key="c" href={`/san-xuat/${o.id}`} className="font-medium text-primary hover:underline">
            {o.code}
          </Link>,
          <span key="p">
            {o.products?.name ?? "—"}{" "}
            <span className="text-muted-foreground">x {num(o.planned_qty)}</span>
          </span>,
          o.product_variants?.code ?? o.products?.code ?? "—",
          "Kho thành phẩm",
          o.created_by ?? "—",
          `${num(o.actual_qty ?? 0)} / ${num(o.planned_qty)}`,
          o.note || "—",
          vntime(o.created_at),
          <Badge key="s" variant="outline" className={o.status === "completed" ? "text-secondary" : "text-muted-foreground"}>
            {STATUS_LABEL[o.status] ?? o.status}
          </Badge>,
        ])}
        empty="Chưa có lệnh sản xuất"
      />
    </div>
  );
}
