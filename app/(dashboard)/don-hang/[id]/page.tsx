import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { num, vnd, vndate } from "@/lib/format";
import { CancelOrderButton } from "./CancelOrderButton";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: order } = await supabase
    .from("orders")
    .select("*, customers(id, name, phone)")
    .eq("id", id)
    .single();
  if (!order) notFound();

  const [items, payments] = await Promise.all([
    supabase
      .from("order_items")
      .select("*, product_lots(id, lot_code, products(name, unit))")
      .eq("order_id", id),
    supabase.from("payments").select("*").eq("order_id", id).order("paid_at"),
  ]);

  const paid = (payments.data ?? [])
    .filter((p) => p.direction === "thu")
    .reduce((s, p) => s + Number(p.amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">{order.code}</h2>
          <StatusBadge status={order.status} />
          <span className="text-sm text-muted-foreground">
            {order.customers?.name} · {vndate(order.order_date)}
          </span>
        </div>
        {order.status !== "cancelled" && <CancelOrderButton orderId={order.id} />}
      </div>

      <DataTable
        headers={["Sản phẩm", "Lô", "SL", "Đơn giá", "Thành tiền"]}
        rows={(items.data ?? []).map((it: any) => [
          it.product_lots?.products?.name ?? "—",
          <Link
            key="l"
            href={`/kho-hang/truy-vet/${it.product_lots?.id}`}
            className="text-primary hover:underline"
          >
            {it.product_lots?.lot_code}
          </Link>,
          `${num(it.quantity)} ${it.product_lots?.products?.unit ?? ""}`,
          vnd(it.unit_price),
          vnd(it.line_total),
        ])}
        empty="Không có dòng hàng"
      />

      <div className="grid max-w-sm gap-1 rounded-xl border bg-card p-4 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Tổng đơn</span>
          <span className="font-semibold">{vnd(order.total_amount)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Đã thu</span>
          <span className="text-secondary">{vnd(paid)}</span>
        </div>
        <div className="flex justify-between border-t pt-1">
          <span className="text-muted-foreground">Còn nợ</span>
          <span className="font-semibold text-accent">{vnd(Number(order.total_amount) - paid)}</span>
        </div>
      </div>
    </div>
  );
}
