import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { vnd, num } from "@/lib/format";
import { DataTable } from "@/components/dashboard/DataTable";
import { ProductFormDialog } from "./ProductFormDialog";
import { ProductActiveToggle } from "./ProductActiveToggle";

const PRODUCT_VIEWS = [
  { key: "list", label: "Sản phẩm" },
  { key: "mau-ma", label: "Mẫu mã" },
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view = "list" } = await searchParams;
  const supabase = await createClient();

  const [products, suppliers, variants, lots, awaitingItems] = await Promise.all([
    supabase.from("products").select("*").order("code"),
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
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex gap-1 rounded-lg bg-muted p-1 w-fit">
            {PRODUCT_VIEWS.map((v) => (
              <Link
                key={v.key}
                href={`/san-pham?view=${v.key}`}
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
    </div>
  );
}
