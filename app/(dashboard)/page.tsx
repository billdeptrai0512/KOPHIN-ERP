import Link from "next/link";
import { AlertTriangle, CheckCircle2, Factory, Package, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Suspense } from "react";
import { MobileStats } from "./MobileStats";
import Loading from "./loading";
import { StatCard } from "@/components/dashboard/StatCard";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { ALL_ORDER_STATUSES } from "@/lib/orderStatus";
import { buildStockByProduct } from "@/lib/product-picks";
import { cn } from "@/lib/utils";
import { vnd, num, vndate } from "@/lib/format";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; m?: string; from?: string; to?: string }>;
}) {
  const { range, m, from, to } = await searchParams;
  // Hai phần tự truy vấn song song; phần nào xong trước hiện trước.
  return (
    <div className="space-y-3 md:space-y-6">
      <div className="md:hidden">
        <Suspense fallback={<Loading />}>
          <MobileStats range={range} metric={m} from={from} to={to} />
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

  const [orders, recent, products, productLots, productionOrders, debt] = await Promise.all([
    supabase.from("orders").select("status, total_amount, order_date").order("created_at", { ascending: false }),
    supabase
      .from("orders")
      .select("id, code, status, total_amount, order_date, customers(name)")
      .order("created_at", { ascending: false })
      .limit(5),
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
  const today = new Date().toISOString().slice(0, 10);

  // Một lượt duy nhất qua allOrders cho mọi số liệu đơn hàng (đếm theo trạng
  // thái, doanh thu hôm nay/tổng) thay vì filter/reduce riêng cho từng số.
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
  const statusPills = ALL_ORDER_STATUSES;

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

  const recentOrders = recent.data ?? [];

  return (
    <>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="max-md:hidden">
          <StatCard
            label="Doanh thu hôm nay"
            value={vnd(todayRevenue)}
            sub={`${todayOrderCount} đơn hôm nay · ${vnd(revenue)} tổng cộng`}
            icon={<CheckCircle2 className="h-5 w-5" />}
            iconClass="bg-secondary/10 text-secondary"
          />
        </div>
        <StatCard
          label="Công nợ phải thu"
          value={vnd(totalDebt)}
          icon={<Wallet className="h-5 w-5" />}
          iconClass="bg-accent/15 text-accent"
        />
        <StatCard
          label="Tồn kho thành phẩm"
          value={`${num(stockQty)} kg`}
          sub={`Giá trị (giá bán): ${vnd(stockValue)}`}
          icon={<Package className="h-5 w-5" />}
          iconClass="bg-primary/10 text-primary"
        />
        <StatCard
          label="Lệnh SX đang mở"
          value={String(activeProduction)}
          icon={<Factory className="h-5 w-5" />}
          iconClass="bg-primary/10 text-primary"
        />
      </div>

      {/* Mobile: một thẻ, lưới 4 cột với số ở trên nhãn; desktop: hàng nút như cũ. */}
      <section className="max-md:rounded-xl max-md:border max-md:bg-card max-md:p-4">
        <h3 className="mb-2 border-b pb-3 font-semibold md:hidden">Trạng thái đơn hàng</h3>
        <div className="grid grid-cols-4 gap-1 md:flex md:flex-wrap md:gap-2">
          {statusPills.map((s) => (
            <Link
              key={s.slug}
              href={`/don-hang?status=${s.slug}`}
              className={cn(
                "flex items-center rounded-lg text-sm hover:bg-muted max-md:flex-col-reverse max-md:justify-end max-md:gap-0.5 max-md:py-2 max-md:text-center max-md:text-xs max-md:leading-tight md:gap-1.5 md:border md:bg-card md:px-3 md:py-1.5",
                (statusCounts[s.slug] ?? 0) === 0 && "text-muted-foreground/50"
              )}
            >
              {s.label} <span className="font-semibold max-md:text-lg">{statusCounts[s.slug] ?? 0}</span>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-4">
          <h3 className="mb-3 font-semibold">Đơn hàng gần đây</h3>
          {recentOrders.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Chưa có đơn hàng</p>
          ) : (
            <div className="text-sm max-md:divide-y max-md:border-t md:space-y-2">
              {recentOrders.map((o: any) => (
                // Mobile: lưới 2×2 (mã + khách | tiền, ngày | trạng thái) vì một hàng
                // ngang không đủ chỗ, chữ đè lên nhau.
                <Link
                  key={o.id}
                  href={`/don-hang?order=${o.id}`}
                  className="max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-x-3 max-md:gap-y-1.5 max-md:py-3 md:flex md:items-center md:justify-between md:gap-2 md:rounded-lg md:px-2 md:py-1.5 md:hover:bg-muted"
                >
                  <span className="min-w-0 max-md:truncate md:flex-1">
                    <span className="font-medium text-primary">{o.code}</span>{" "}
                    <span className="text-muted-foreground">· {o.customers?.name ?? "—"}</span>
                  </span>
                  <span className="shrink-0 text-muted-foreground max-md:order-3 max-md:self-center max-md:text-xs">
                    {vndate(o.order_date)}
                  </span>
                  <span className="shrink-0 font-semibold max-md:order-2 max-md:text-right md:font-medium">
                    {vnd(o.total_amount)}
                  </span>
                  <span className="shrink-0 max-md:order-4 max-md:text-right">
                    <StatusBadge status={o.status} />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border bg-card p-4">
          <h3 className="mb-3 flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-4 w-4 text-destructive" /> Cảnh báo tồn kho thấp
          </h3>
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
