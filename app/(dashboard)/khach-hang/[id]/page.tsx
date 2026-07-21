import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { StatCard } from "@/components/dashboard/StatCard";
import { vnd, vndate } from "@/lib/format";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: customer } = await supabase.from("customers").select("*").eq("id", id).single();
  if (!customer) notFound();

  const [debt, orders, payments] = await Promise.all([
    supabase.from("v_customer_debt").select("*").eq("customer_id", id).single(),
    supabase.from("orders").select("*").eq("customer_id", id).order("order_date", { ascending: false }),
    supabase.from("payments").select("*, orders(code)").eq("customer_id", id).order("paid_at", { ascending: false }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">{customer.name}</h2>
        <p className="text-sm text-muted-foreground">
          {customer.phone ?? "—"} · {customer.address ?? "—"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Tổng mua" value={vnd(debt.data?.total_ordered)} />
        <StatCard label="Đã trả" value={vnd(debt.data?.total_paid)} />
        <StatCard label="Công nợ" value={vnd(debt.data?.debt_balance)} />
      </div>

      <section className="space-y-2">
        <h3 className="font-semibold">Đơn hàng</h3>
        <DataTable
          headers={["Mã đơn", "Ngày", "Tổng tiền", "Trạng thái"]}
          rows={(orders.data ?? []).map((o: any) => [
            <Link key="c" href={`/don-hang/${o.id}`} className="font-medium text-primary hover:underline">
              {o.code}
            </Link>,
            vndate(o.order_date),
            vnd(o.total_amount),
            <StatusBadge key="s" status={o.status} />,
          ])}
          empty="Chưa có đơn hàng"
        />
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">Lịch sử thanh toán</h3>
        <DataTable
          headers={["Ngày", "Loại", "Đơn", "Số tiền", "Ghi chú"]}
          rows={(payments.data ?? []).map((p: any) => [
            vndate(p.paid_at),
            p.direction === "thu" ? "Thu" : "Chi",
            p.orders?.code ?? "—",
            vnd(p.amount),
            p.note ?? "—",
          ])}
          empty="Chưa có thanh toán"
        />
      </section>
    </div>
  );
}
