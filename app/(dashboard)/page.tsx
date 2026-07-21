import { CheckCircle2, Factory, Package, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { StatCard } from "@/components/dashboard/StatCard";
import { vnd, num } from "@/lib/format";

export default async function DashboardPage() {
  const supabase = await createClient();

  const [orders, productLots, productionOrders, debt] = await Promise.all([
    supabase.from("orders").select("total_amount, status"),
    supabase.from("product_lots").select("quantity_remaining"),
    supabase.from("production_orders").select("status"),
    supabase.from("v_customer_debt").select("debt_balance"),
  ]);

  const confirmedOrders = (orders.data ?? []).filter((o) => o.status === "confirmed");
  const revenue = confirmedOrders.reduce((s, o) => s + Number(o.total_amount), 0);
  const stockQty = (productLots.data ?? []).reduce(
    (s, l) => s + Number(l.quantity_remaining),
    0
  );
  const activeProduction = (productionOrders.data ?? []).filter(
    (p) => p.status === "in_progress" || p.status === "draft"
  ).length;
  const totalDebt = (debt.data ?? []).reduce((s, d) => s + Number(d.debt_balance), 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Doanh thu (đơn chốt)"
          value={vnd(revenue)}
          sub={`${confirmedOrders.length} đơn hàng`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          iconClass="bg-secondary/10 text-secondary"
        />
        <StatCard
          label="Công nợ phải thu"
          value={vnd(totalDebt)}
          icon={<Wallet className="h-5 w-5" />}
          iconClass="bg-accent/15 text-accent"
        />
        <StatCard
          label="Tồn kho thành phẩm"
          value={`${num(stockQty)} kg`}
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
      <p className="text-sm text-muted-foreground">
        Chào mừng đến Kophin ERP — quản lý sản xuất và bán hàng với truy vết lô đầy đủ.
      </p>
    </div>
  );
}
