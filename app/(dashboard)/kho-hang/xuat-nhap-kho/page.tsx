import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { Button } from "@/components/ui/button";
import { num, vntime } from "@/lib/format";

const ACTION_LABEL: Record<string, string> = { in: "Nhập kho", out: "Xuất kho", adjust: "Điều chỉnh kho" };

export default async function Page() {
  const supabase = await createClient();
  const { data: txs } = await supabase
    .from("warehouse_transactions")
    .select("id, direction, quantity, note, created_at, product_lots(product_id, products(code, name), suppliers(name))")
    .not("product_lot_id", "is", null)
    .order("created_at", { ascending: true });

  const all = txs ?? [];
  // Running "Có thể bán" balance per product: walk oldest -> newest to
  // accumulate correctly, then reverse for newest-first display.
  const runningByProduct = new Map<string, number>();
  const withBalance = all.map((t: any) => {
    const pid = t.product_lots?.product_id ?? "unknown";
    const delta = t.direction === "out" ? -Number(t.quantity) : Number(t.quantity);
    const balance = (runningByProduct.get(pid) ?? 0) + delta;
    runningByProduct.set(pid, balance);
    return { ...t, delta, balance };
  });
  const rows = [...withBalance].reverse();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex w-fit gap-1 rounded-lg bg-muted p-1">
          <span className="rounded-md bg-card px-3 py-1.5 text-sm font-medium shadow-sm">Sản phẩm</span>
          <span className="px-3 py-1.5 text-sm text-muted-foreground/50">Nguyên phụ liệu</span>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled>
            Tính giá vốn
          </Button>
          <Button variant="outline" disabled>
            Xuất
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between border-b pb-2">
        <span className="border-b-2 border-primary px-1 pb-2 text-sm font-medium text-primary">Sản phẩm</span>
        <div className="flex gap-2 text-sm text-muted-foreground">
          <span className="rounded-md border bg-card px-2 py-1.5">Có thể bán</span>
          <span className="rounded-md border bg-card px-2 py-1.5">30 ngày qua</span>
        </div>
      </div>

      <DataTable
        headers={["Hành động", "Chi tiết", "Sản phẩm", "Nhà cung cấp", "Thời điểm", "Thay đổi", "Có thể bán"]}
        rows={rows.map((t: any) => [
          ACTION_LABEL[t.direction] ?? t.direction,
          t.note || "—",
          t.product_lots?.products ? `${t.product_lots.products.name} (${t.product_lots.products.code})` : "—",
          t.product_lots?.suppliers?.name ?? "—",
          vntime(t.created_at),
          <span key="d" className={t.delta >= 0 ? "text-secondary" : "text-destructive"}>
            {t.delta >= 0 ? `+${num(t.delta)}` : num(t.delta)}
          </span>,
          num(t.balance),
        ])}
        empty="Chưa có phát sinh xuất - nhập kho"
      />
    </div>
  );
}
