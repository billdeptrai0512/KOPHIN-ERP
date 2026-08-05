import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DataTable } from "@/components/dashboard/DataTable";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { num, vnd, vndate } from "@/lib/format";
import { CancelOrderButton } from "./CancelOrderButton";
import { OrderStatusSelect } from "./OrderStatusSelect";

const SHIPPING_LABEL: Record<string, string> = {
  ghn: "GHN",
  ghtk: "GHTK",
  viettelpost: "Viettel Post",
  self: "Tự giao",
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: order } = await supabase
    .from("orders")
    .select("*, customers(id, name, phone)")
    .eq("id", id)
    .single();
  if (!order) notFound();

  const [items, payments, staff] = await Promise.all([
    supabase
      .from("order_items")
      .select("*, product_lots(id, lot_code, products(name, unit))")
      .eq("order_id", id),
    supabase.from("payments").select("*").eq("order_id", id).order("paid_at"),
    supabase.from("v_staff").select("id, email"),
  ]);

  const staffEmail = (staffId: string | null) =>
    (staff.data ?? []).find((s) => s.id === staffId)?.email ?? "—";

  const paid = (payments.data ?? [])
    .filter((p) => p.direction === "thu")
    .reduce((s, p) => s + Number(p.amount), 0);

  const notes = [
    { label: "Hóa đơn", value: order.note_invoice },
    { label: "Nội bộ", value: order.note_internal },
    { label: "Để in", value: order.note_print },
  ].filter((n) => n.value);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">{order.code}</h2>
          {order.status === "cancelled" ? (
            <StatusBadge status={order.status} />
          ) : (
            <OrderStatusSelect orderId={order.id} status={order.status} />
          )}
          <span className="text-sm text-muted-foreground">
            {order.customers ? (
              <Link href={`/khach-hang/${order.customers.id}`} className="text-primary hover:underline">
                {order.customers.name}
              </Link>
            ) : (
              "—"
            )}{" "}
            · {vndate(order.order_date)}
          </span>
          {(order.tags ?? []).length > 0 && (
            <span className="flex flex-wrap gap-1">
              {(order.tags as string[]).map((t) => (
                <Badge key={t} variant="outline">
                  {t}
                </Badge>
              ))}
            </span>
          )}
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="space-y-1 rounded-xl border bg-card p-4 text-sm">
          <h3 className="mb-2 font-semibold">Giá trị đơn hàng</h3>
          <Row label="Tạm tính" value={vnd(order.subtotal)} />
          <Row label="Giảm giá" value={`-${vnd(order.discount_amount)}`} />
          <Row label="Phí vận chuyển" value={order.free_shipping ? "Miễn phí" : vnd(order.shipping_fee)} />
          <Row label="Phụ thu" value={vnd(order.surcharge)} />
          {Number(order.tax_amount) > 0 && <Row label="Thuế" value={vnd(order.tax_amount)} />}
          <div className="flex justify-between border-t pt-1 font-semibold">
            <span>Tổng đơn</span>
            <span>{vnd(order.total_amount)}</span>
          </div>
        </section>

        <section className="space-y-1 rounded-xl border bg-card p-4 text-sm">
          <h3 className="mb-2 font-semibold">Thanh toán</h3>
          <Row label="Khách đưa" value={vnd(order.cash_received)} />
          <Row label="Chuyển khoản" value={vnd(order.bank_transfer_amount)} />
          <Row label="Đã thu (phiếu thu)" value={vnd(paid)} />
          <div className="flex justify-between border-t pt-1">
            <span className="text-muted-foreground">Còn nợ</span>
            <span className="font-semibold text-accent">{vnd(Number(order.total_amount) - paid)}</span>
          </div>
        </section>

        <section className="space-y-1 rounded-xl border bg-card p-4 text-sm">
          <h3 className="mb-2 font-semibold">Giao nhận</h3>
          <Row label="Người nhận" value={order.recipient_name || "—"} />
          <Row label="SĐT" value={order.recipient_phone || order.customers?.phone || "—"} />
          <Row label="Địa chỉ" value={order.recipient_address || "—"} />
          <Row label="Dự kiến giao" value={vndate(order.expected_delivery_at)} />
          <Row
            label="Vận chuyển"
            value={order.shipping_unit ? (SHIPPING_LABEL[order.shipping_unit] ?? order.shipping_unit) : "—"}
          />
          {order.tracking_code && <Row label="Mã vận đơn" value={order.tracking_code} />}
        </section>

        <section className="space-y-1 rounded-xl border bg-card p-4 text-sm">
          <h3 className="mb-2 font-semibold">Nhân viên</h3>
          <Row label="NV xử lý" value={staffEmail(order.assigned_staff_id)} />
          <Row label="NV chăm sóc" value={staffEmail(order.care_staff_id)} />
        </section>

        {notes.length > 0 && (
          <section className="space-y-2 rounded-xl border bg-card p-4 text-sm lg:col-span-2">
            <h3 className="font-semibold">Ghi chú</h3>
            {notes.map((n) => (
              <div key={n.label}>
                <span className="text-muted-foreground">{n.label}: </span>
                {n.value}
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}
