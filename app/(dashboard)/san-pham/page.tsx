import Link from "next/link";
import { Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { vnd, num } from "@/lib/format";
import { DataTable } from "@/components/dashboard/DataTable";
import { createMaterial, createBomLine, deleteBomLine } from "./actions";
import { ProductFormDialog } from "./ProductFormDialog";
import { ProductActiveToggle } from "./ProductActiveToggle";

const TABS = [
  { key: "san-pham", label: "Sản phẩm" },
  { key: "npl", label: "Nguyên phụ liệu" },
  { key: "dinh-muc", label: "Định mức" },
] as const;

const PRODUCT_VIEWS = [
  { key: "list", label: "Sản phẩm" },
  { key: "mau-ma", label: "Mẫu mã" },
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; view?: string }>;
}) {
  const { tab = "san-pham", view = "list" } = await searchParams;
  const supabase = await createClient();

  const [products, materials, boms, suppliers, variants, lots, awaitingItems] = await Promise.all([
    supabase.from("products").select("*").order("code"),
    supabase.from("materials").select("*").order("code"),
    supabase
      .from("boms")
      .select("id, qty_per_unit, products(code, name, unit), materials(code, name, unit)")
      .order("id"),
    supabase.from("suppliers").select("id, name").order("name"),
    supabase.from("product_variants").select("*, products(code, name)").order("code"),
    supabase.from("product_lots").select("product_id, quantity_produced, quantity_remaining"),
    supabase
      .from("order_items")
      .select("quantity, product_lots(product_id), orders!inner(status)")
      .eq("orders.status", "awaiting_shipment"),
  ]);

  const variantCountByProduct = new Map<string, number>();
  for (const v of variants.data ?? []) {
    variantCountByProduct.set(v.product_id, (variantCountByProduct.get(v.product_id) ?? 0) + 1);
  }

  const lotsAgg = new Map<string, { produced: number; remaining: number }>();
  for (const l of lots.data ?? []) {
    const cur = lotsAgg.get(l.product_id) ?? { produced: 0, remaining: 0 };
    cur.produced += Number(l.quantity_produced);
    cur.remaining += Number(l.quantity_remaining);
    lotsAgg.set(l.product_id, cur);
  }

  const awaitingByProduct = new Map<string, number>();
  for (const it of (awaitingItems.data ?? []) as any[]) {
    const pid = it.product_lots?.product_id;
    if (!pid) continue;
    awaitingByProduct.set(pid, (awaitingByProduct.get(pid) ?? 0) + Number(it.quantity));
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-lg bg-muted p-1 w-fit">
        {TABS.map((t: any) => (
          <Link
            key={t.key}
            href={`/san-pham?tab=${t.key}`}
            className={cn(
              "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
              tab === t.key
                ? "bg-card shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "san-pham" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex gap-1 rounded-lg bg-muted p-1 w-fit">
              {PRODUCT_VIEWS.map((v) => (
                <Link
                  key={v.key}
                  href={`/san-pham?tab=san-pham&view=${v.key}`}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    view === v.key
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {v.label}
                </Link>
              ))}
            </div>
            <ProductFormDialog suppliers={suppliers.data ?? []} />
          </div>

          {view === "mau-ma" ? (
            <DataTable
              headers={["Mã mẫu", "Sản phẩm", "Thuộc tính", "Mã vạch", "Giá nhập", "Giá bán"]}
              rows={(variants.data ?? []).map((v: any) => [
                <span key="c" className="font-medium text-primary">
                  {v.code}
                </span>,
                v.products?.name ?? "—",
                Object.entries(v.attribute_values ?? {})
                  .map(([, val]) => val)
                  .join(" / ") || "—",
                v.barcode || "—",
                v.cost_price ? vnd(v.cost_price) : "—",
                v.sale_price ? vnd(v.sale_price) : "—",
              ])}
              empty="Chưa có mẫu mã nào"
            />
          ) : (
            <DataTable
              headers={[
                "",
                "Mã SP",
                "Tên sản phẩm",
                "Danh mục",
                "Số mẫu mã",
                "Tổng nhập",
                "Chờ vận chuyển",
                "Tổng tồn kho",
                "Giá bán",
              ]}
              rows={(products.data ?? []).map((p: any) => {
                const agg = lotsAgg.get(p.id) ?? { produced: 0, remaining: 0 };
                return [
                  <ProductActiveToggle key="t" id={p.id} active={p.is_active ?? true} />,
                  p.code,
                  p.name,
                  p.category || "—",
                  num(variantCountByProduct.get(p.id) ?? 0),
                  num(agg.produced),
                  num(awaitingByProduct.get(p.id) ?? 0),
                  num(agg.remaining),
                  p.sale_price ? vnd(p.sale_price) : "—",
                ];
              })}
              empty="Chưa có sản phẩm"
            />
          )}
        </section>
      )}

      {tab === "npl" && (
        <section className="space-y-4">
          <form
            action={createMaterial}
            className="grid grid-cols-2 items-end gap-2 rounded-xl border bg-card p-4 md:grid-cols-4"
          >
            <Input name="code" placeholder="Mã NPL *" required />
            <Input name="name" placeholder="Tên nguyên phụ liệu *" required />
            <Input name="unit" placeholder="Đơn vị (kg, cái) *" required />
            <Button type="submit">Thêm NPL</Button>
          </form>
          <DataTable
            headers={["Mã", "Tên", "Đơn vị"]}
            rows={(materials.data ?? []).map((m: any) => [m.code, m.name, m.unit])}
            empty="Chưa có nguyên phụ liệu"
          />
        </section>
      )}

      {tab === "dinh-muc" && (
        <section className="space-y-4">
          <form
            action={createBomLine}
            className="grid grid-cols-2 items-end gap-2 rounded-xl border bg-card p-4 md:grid-cols-4"
          >
            <select
              name="product_id"
              required
              className="h-9 rounded-md border bg-transparent px-3 text-sm"
            >
              <option value="">— Sản phẩm —</option>
              {(products.data ?? []).map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              name="material_id"
              required
              className="h-9 rounded-md border bg-transparent px-3 text-sm"
            >
              <option value="">— NPL —</option>
              {(materials.data ?? []).map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <Input
              name="qty_per_unit"
              type="number"
              step="0.0001"
              placeholder="SL / 1 đơn vị SP *"
              required
            />
            <Button type="submit">Thêm định mức</Button>
          </form>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left">
                  <th className="px-4 py-2.5 font-medium">Sản phẩm</th>
                  <th className="px-4 py-2.5 font-medium">NPL</th>
                  <th className="px-4 py-2.5 font-medium">SL / đơn vị</th>
                  <th className="w-12" />
                </tr>
              </thead>
              <tbody>
                {(boms.data ?? []).length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                      Chưa có định mức
                    </td>
                  </tr>
                )}
                {(boms.data ?? []).map((b: any) => (
                  <tr key={b.id} className="border-b last:border-0">
                    <td className="px-4 py-2.5">{b.products?.name}</td>
                    <td className="px-4 py-2.5">{b.materials?.name}</td>
                    <td className="px-4 py-2.5">
                      {Number(b.qty_per_unit)} {b.materials?.unit} / 1 {b.products?.unit}
                    </td>
                    <td className="px-2 py-2.5">
                      <form action={deleteBomLine}>
                        <input type="hidden" name="id" value={b.id} />
                        <button className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
