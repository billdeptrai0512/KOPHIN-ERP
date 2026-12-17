import Link from "next/link";
import { AlertTriangle, CheckCircle2, ClipboardList, Factory, Package, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Suspense } from "react";
import { Forecast, MobileStats } from "./MobileStats";
import Loading from "./loading";
import { CardHeader, StatCard } from "@/components/dashboard/StatCard";
import { buildStockByProduct } from "@/lib/product-picks";
import { vnd, num } from "@/lib/format";
import { ALL_ORDER_STATUSES, ORDER_STATUS_BG } from "@/lib/orderStatus";
import { cn } from "@/lib/utils";
import { isoDay } from "@/lib/stats";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; m?: string; from?: string; to?: string; tfrom?: string; tto?: string }>;
}) {
  const { range, m, from, to, tfrom, tto } = await searchParams;
  // Hai phần tự truy vấn song song; phần nào xong trước hiện trước.
  // flex + order: trên điện thoại các card của Overview xếp lại theo thứ tự
  // riêng (lưới của chúng thành `contents`), desktop giữ bố cục lưới.
  return (
    <div className="flex flex-col gap-3 md:gap-6">
      <div className="md:hidden">
        <Suspense fallback={<Loading />}>
          <MobileStats range={range} metric={m} from={from} to={to} tfrom={tfrom} tto={tto} />
        </Suspense>
      </div>
      <Suspense fallback={<div className="max-md:hidden"><Loading /></div>}>
        <Overview />
      </Suspense>
    </div>
  );
}

async function Overview() {
  const supabase = await createClient();

  const [orders, products, productLots, productionOrders, debt] = await Promise.all([
    supabase.from("orders").select("status, total_amount, order_date").order("created_at", { ascending: false }),
    supabase
      .from("products")
      .select("id, code, name, unit, sale_price, low_stock_alert, low_stock_threshold")
      .eq("is_active", true),
    supabase.from("product_lots").select("product_id, quantity_remaining"),
    supabase
      .from("production_orders")
      .select("id", { count: "exact", head: true })
      .in("status", ["draft", "in_progress"]),
    supabase.from("v_customer_debt").select("debt_balance"),
  ]);

  const allOrders = orders.data ?? [];
  // Ngày theo giờ VN (order_date là ngày VN) — toISOString là UTC, trước 7h sáng sẽ lệch về hôm qua.
  // eslint-disable-next-line react-hooks/purity -- server component, mỗi request render một lần
  const today = isoDay(Date.now());

  // Một lượt duy nhất qua allOrders cho đếm trạng thái, doanh thu hôm nay/tổng
  // thay vì filter/reduce riêng cho từng số.
  const statusCounts: Record<string, number> = {};
  let revenue = 0;
  let todayOrderCount = 0;
  let todayRevenue = 0;
  for (const o of allOrders) {
    statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;
    if (o.status === "cancelled") continue;
    revenue += Number(o.total_amount);
    if (o.order_date === today) {
      todayOrderCount++;
      todayRevenue += Number(o.total_amount);
    }
  }

  const stockByProduct = buildStockByProduct(productLots.data ?? []);
  const stockQty = (productLots.data ?? []).reduce((s, l) => s + Number(l.quantity_remaining), 0);

  const productsWithStock = (products.data ?? []).map((p) => ({
    ...p,
    stock: stockByProduct.get(p.id) ?? 0,
  }));
  let stockValue = 0;
  // Ngưỡng = 0 là mặc định của modal Tạo sản phẩm (chưa ai chỉnh), coi như
  // "chưa thiết lập cảnh báo" — không thì sản phẩm mới nào cũng báo thiếu.
  const lowStock: typeof productsWithStock = [];
  for (const p of productsWithStock) {
    stockValue += p.stock * Number(p.sale_price ?? 0);
    if (p.low_stock_alert && Number(p.low_stock_threshold) > 0 && p.stock <= Number(p.low_stock_threshold)) {
      lowStock.push(p);
    }
  }
  lowStock.sort((a, b) => a.stock - b.stock);

  const activeProduction = productionOrders.count ?? 0;
  const totalDebt = (debt.data ?? []).reduce((s, d) => s + Number(d.debt_balance), 0);


  return (
    <>

      <div className="grid gap-4 max-md:contents sm:grid-cols-2 xl:grid-cols-4">
        <div className="max-md:hidden">
          <StatCard
            label="Doanh thu hôm nay"
            value={vnd(todayRevenue)}
            sub={`${todayOrderCount} đơn hôm nay · ${vnd(revenue)} tổng cộng`}
            icon={<CheckCircle2 className="h-5 w-5" />}
            iconClass="bg-secondary/10 text-secondary"
          />
        </div>
        <div className="max-md:order-1">
          <StatCard
            label="Công nợ phải thu"
            value={vnd(totalDebt)}
            icon={<Wallet className="h-5 w-5" />}
            iconClass="bg-accent/15 text-accent"
          />
        </div>
        <div className="max-md:order-3">
          <StatCard
          label="Tồn kho thành phẩm"
          value={`${num(stockQty)} kg`}
          sub={`Giá trị (giá bán): ${vnd(stockValue)}`}
          icon={<Package className="h-5 w-5" />}
          iconClass="bg-primary/10 text-primary"
          />
        </div>
        <div className="max-md:order-5">
          <StatCard
            label="Lệnh SX đang mở"
            value={String(activeProduction)}
            icon={<Factory className="h-5 w-5" />}
            iconClass="bg-primary/10 text-primary"
          />
        </div>
      </div>


      {/* Điện thoại: lưới 4 cột, số trên nhãn. Desktop: ô một dòng có chấm màu
          trạng thái, nhãn trái số phải — 9 cột chen chúc làm nhãn gãy dòng. */}
      <section className="rounded-xl border bg-card p-4 max-md:order-2">
        <CardHeader label="Trạng thái đơn hàng" icon={<ClipboardList className="h-5 w-5" />} className="mb-3" />
        <div className="grid grid-cols-3 gap-1 md:gap-2">
          {ALL_ORDER_STATUSES.map((s) => {
            const n = statusCounts[s.slug] ?? 0;
            return (
              <Link
                key={s.slug}
                href={`/don-hang?status=${s.slug}`}
                className={cn(
                  "flex flex-col-reverse justify-end gap-0.5 rounded-lg bg-muted py-2 text-center text-xs leading-tight transition-colors hover:bg-border",
                  "md:flex-row md:items-center md:justify-start md:gap-2 md:px-3 md:text-left md:text-sm",
                  n === 0 && "text-muted-foreground/50"
                )}
              >
                <span className={cn("size-2 shrink-0 rounded-full max-md:hidden", n ? ORDER_STATUS_BG[s.slug] : "bg-muted-foreground/30")} />
                <span className="md:flex-1 md:truncate">{s.label}</span>
                <span className="text-lg font-semibold md:text-base">{n}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 max-md:contents lg:grid-cols-2">
        <div className="max-md:order-4 [&>*]:h-full">
          <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
            <Forecast />
          </Suspense>
        </div>

        <section className="rounded-xl border bg-card p-4 max-md:order-6">
          <CardHeader
            label="Cảnh báo tồn kho thấp"
            icon={<AlertTriangle className="h-5 w-5" />}
            iconClass="bg-destructive/10 text-destructive"
            className="mb-3"
          />
          {lowStock.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Không có sản phẩm nào dưới ngưỡng cảnh báo
            </p>
          ) : (
            <div className="space-y-2 text-sm">
              {lowStock.map((p) => (
                <Link
                  key={p.id}
                  href="/san-pham"
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-muted"
                >
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium">{p.name}</span>{" "}
                    <span className="text-muted-foreground">({p.code})</span>
                  </span>
                  <span className="shrink-0 text-destructive">
                    Còn {num(p.stock)} / ngưỡng {num(p.low_stock_threshold)} {p.unit}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
